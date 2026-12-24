/**
 * Every permission rule in Vhudzulo (section 2 of the System Documentation).
 *
 * These are pure functions: a service loads the record, asks a policy, then acts.
 * Tests in tests/unit/policies.test.ts check every role against every rule.
 */
import type { AgencyRole, ListingStatus, ProviderType, StaffRoleName } from "@/generated/prisma/enums";
import type { Actor, MaybeActor } from "./actor";

export type { Actor, MaybeActor } from "./actor";

export type ListingFacts = {
  status: ListingStatus;
  /** The agency or private provider is suspended, so the listing is off the site. */
  ownerSuspended: boolean;
  createdById: string;
  assignedAgentId: string | null;
  agencyId: string | null;
  providerProfileId: string | null;
};

export type ConversationFacts = {
  seekerId: string;
  responsibleProviderId: string;
  listing: ListingFacts;
};

const ALL_ADMINS: StaffRoleName[] = ["ADMIN", "SUPER_ADMIN"];

function hasStaffRole(actor: MaybeActor, ...roles: StaffRoleName[]) {
  return actor !== null && roles.some((role) => actor.staffRoles.includes(role));
}

function agencyRole(actor: MaybeActor, agencyId: string | null): AgencyRole | null {
  if (!actor || !agencyId) return null;
  return actor.memberships.find((m) => m.agencyId === agencyId)?.role ?? null;
}

function ownsPrivately(actor: MaybeActor, listing: ListingFacts) {
  return actor !== null && listing.providerProfileId !== null &&
    actor.providers.some((p) => p.id === listing.providerProfileId);
}

// ---------- Signed-in basics ----------

export const canUseDashboard = (actor: MaybeActor): actor is Actor => actor !== null;

export function canEditProfile(actor: MaybeActor, userId: string) {
  return actor?.userId === userId;
}

// ---------- Listings ----------

/** The only meaning of "public" in Vhudzulo. Database queries use PUBLIC in services/properties.ts. */
export const isPublic = (listing: ListingFacts) => listing.status === "PUBLISHED" && !listing.ownerSuspended;

export function canCreateListing(
  actor: MaybeActor,
  owner: { agencyId: string } | { providerProfileId: string },
) {
  if (!actor) return false;
  if ("agencyId" in owner) return agencyRole(actor, owner.agencyId) !== null;
  return actor.providers.some((p) => p.id === owner.providerProfileId);
}

/** A seller advertises sales, a landlord rentals and a developer developments. */
export function providerMayAdvertise(type: ProviderType, category: "SALE" | "RENT" | "DEVELOPMENT") {
  return { PRIVATE_SELLER: "SALE", PRIVATE_LANDLORD: "RENT", DEVELOPER: "DEVELOPMENT" }[type] === category;
}

/** Edit, add photos, submit for review or close. */
export function canManageListing(actor: MaybeActor, listing: ListingFacts) {
  if (!actor) return false;
  if (ownsPrivately(actor, listing)) return true;
  const role = agencyRole(actor, listing.agencyId);
  if (role === "OWNER" || role === "MANAGER") return true;
  return role === "AGENT" &&
    (listing.assignedAgentId === actor.userId || listing.createdById === actor.userId);
}

/** Agents keep the listings they are given. Owners and managers decide who is responsible. */
export function canAssignAgent(actor: MaybeActor, agencyId: string | null) {
  const role = agencyRole(actor, agencyId);
  return role === "OWNER" || role === "MANAGER";
}

/** Any link to the listing is a conflict of interest, not only ownership. */
export function hasListingConflict(actor: Actor, listing: ListingFacts) {
  return listing.createdById === actor.userId ||
    listing.assignedAgentId === actor.userId ||
    ownsPrivately(actor, listing) ||
    agencyRole(actor, listing.agencyId) !== null;
}

export function canReadReviewQueue(actor: MaybeActor) {
  return hasStaffRole(actor, "LISTING_MODERATOR");
}

/** Approve, reject, request changes, suspend or restore. */
export function canDecideListing(actor: MaybeActor, listing: ListingFacts) {
  return actor !== null && canReadReviewQueue(actor) && !hasListingConflict(actor, listing);
}

/** When this is false, answer "not found" so the listing's existence is not revealed. */
export function canViewListing(actor: MaybeActor, listing: ListingFacts) {
  return isPublic(listing) || canManageListing(actor, listing) || canReadReviewQueue(actor);
}

// ---------- Favourites, enquiries and viewings ----------

export function canContactProvider(actor: MaybeActor, listing: ListingFacts) {
  return actor !== null && isPublic(listing) && !hasListingConflict(actor, listing);
}

/**
 * The provider's side of an enquiry or viewing. For agency listings a current
 * membership is required, so access ends the moment a member is deactivated.
 */
export function canActAsProvider(actor: MaybeActor, c: ConversationFacts) {
  if (!actor) return false;
  if (c.listing.providerProfileId) return ownsPrivately(actor, c.listing);
  const role = agencyRole(actor, c.listing.agencyId);
  if (role === "OWNER" || role === "MANAGER") return true;
  return role === "AGENT" && c.responsibleProviderId === actor.userId;
}

/** Staff are deliberately absent: they have no general access to private messages. */
export function canViewConversation(actor: MaybeActor, c: ConversationFacts) {
  return actor !== null && (c.seekerId === actor.userId || canActAsProvider(actor, c));
}

// ---------- Community ----------

/** Nobody reviews a listing they are linked to. Reading is open to everyone. */
export const canReviewListing = canContactProvider;

/** Community moderators handle new reports. Escalated ones go to administrators. */
export function reportQueues(actor: MaybeActor): ("OPEN" | "ESCALATED")[] {
  return [...(canModerateCommunity(actor) ? ["OPEN" as const] : []), ...(hasStaffRole(actor, ...ALL_ADMINS) ? ["ESCALATED" as const] : [])];
}

/** Never your own post, and never an appeal against your own decision. */
export function canActOnReport(actor: MaybeActor, r: { status: string; authorId: string; appealedModeratorId: string | null }) {
  return actor !== null && actor.userId !== r.authorId && actor.userId !== r.appealedModeratorId && reportQueues(actor).some((q) => q === r.status);
}

// ---------- Agencies ----------

export function canViewAgencyWorkspace(actor: MaybeActor, agencyId: string) {
  return agencyRole(actor, agencyId) !== null;
}

export function canEditAgency(actor: MaybeActor, agencyId: string) {
  return agencyRole(actor, agencyId) === "OWNER";
}

/** Members of the agency see each other. Only owners and managers see invitations. */
export function canViewInvitations(actor: MaybeActor, agencyId: string) {
  return canManageMember(actor, agencyId, "AGENT");
}

/** Owners manage managers and agents; managers manage agents. Nobody manages an owner. */
export function canManageMember(actor: MaybeActor, agencyId: string, memberRole: AgencyRole) {
  const role = agencyRole(actor, agencyId);
  if (role === "OWNER") return memberRole !== "OWNER";
  return role === "MANAGER" && memberRole === "AGENT";
}

// ---------- Staff ----------

export function canEnterStaffArea(actor: MaybeActor) {
  return actor !== null && actor.staffRoles.length > 0;
}

export function canViewUsers(actor: MaybeActor) {
  return hasStaffRole(actor, "SUPPORT", ...ALL_ADMINS);
}

export function canManageUsers(actor: MaybeActor) {
  return hasStaffRole(actor, ...ALL_ADMINS);
}

/** Only a super administrator touches an administrator's account, and nobody changes their own. */
export function canChangeUserStatus(actor: MaybeActor, target: { userId: string; staffRoles: StaffRoleName[] }) {
  if (!actor || actor.userId === target.userId) return false;
  if (target.staffRoles.some((r) => ALL_ADMINS.includes(r))) return hasStaffRole(actor, "SUPER_ADMIN");
  return canManageUsers(actor);
}

export const canViewAgencies = canViewUsers;
export const canManageAgencies = canManageUsers;

export function canReadAudit(actor: MaybeActor) {
  return hasStaffRole(actor, ...ALL_ADMINS);
}

export function canModerateCommunity(actor: MaybeActor) {
  return hasStaffRole(actor, "COMMUNITY_MODERATOR");
}

export function canReviewVerification(actor: MaybeActor) {
  return hasStaffRole(actor, "VERIFICATION_OFFICER");
}

/** Only a super administrator controls administrator access, and nobody changes their own roles. */
export function canChangeStaffRole(actor: MaybeActor, targetUserId: string, role: StaffRoleName) {
  if (!actor || actor.userId === targetUserId) return false;
  if (ALL_ADMINS.includes(role)) return hasStaffRole(actor, "SUPER_ADMIN");
  return hasStaffRole(actor, ...ALL_ADMINS);
}
