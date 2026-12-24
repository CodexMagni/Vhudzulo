/** Every role against every protected action (section 2 of the System Documentation). */
import { describe, expect, it } from "vitest";
import * as can from "@/server/policies";
import type { Actor, ConversationFacts, ListingFacts, MaybeActor } from "@/server/policies";

const actor = (userId: string, extra: Partial<Actor> = {}): Actor => ({
  userId, name: userId, email: `${userId}@vhudzulo.test`, image: null,
  staffRoles: [], staffNeedsTwoFactor: false, providers: [], memberships: [], ...extra,
});
const member = (agencyId: string, role: "OWNER" | "MANAGER" | "AGENT") => ({ memberships: [{ agencyId, agencyName: agencyId, role }] });

const PEOPLE = {
  guest: null,
  seeker: actor("seeker"),
  landlord: actor("landlord", { providers: [{ id: "profile-1", type: "PRIVATE_LANDLORD" }] }),
  otherLandlord: actor("otherLandlord", { providers: [{ id: "profile-2", type: "PRIVATE_LANDLORD" }] }),
  agentA: actor("agentA", member("A", "AGENT")),
  colleagueA: actor("colleagueA", member("A", "AGENT")),
  managerA: actor("managerA", member("A", "MANAGER")),
  ownerA: actor("ownerA", member("A", "OWNER")),
  agentB: actor("agentB", member("B", "AGENT")),
  ownerB: actor("ownerB", member("B", "OWNER")),
  listingModerator: actor("listingModerator", { staffRoles: ["LISTING_MODERATOR"] }),
  communityModerator: actor("communityModerator", { staffRoles: ["COMMUNITY_MODERATOR"] }),
  verifier: actor("verifier", { staffRoles: ["VERIFICATION_OFFICER"] }),
  support: actor("support", { staffRoles: ["SUPPORT"] }),
  admin: actor("admin", { staffRoles: ["ADMIN"] }),
  superAdmin: actor("superAdmin", { staffRoles: ["SUPER_ADMIN"] }),
  staffWithoutTwoFactor: actor("staffWithoutTwoFactor", { staffNeedsTwoFactor: true }),
} satisfies Record<string, MaybeActor>;
type Person = keyof typeof PEOPLE;
const everyone = Object.keys(PEOPLE) as Person[];
const signedIn = everyone.filter((p) => p !== "guest");

const privateListing = (status: ListingFacts["status"]): ListingFacts => ({ status, ownerSuspended: false, createdById: "landlord", assignedAgentId: null, agencyId: null, providerProfileId: "profile-1" });
const agencyListing = (status: ListingFacts["status"]): ListingFacts => ({ status, ownerSuspended: false, createdById: "agentA", assignedAgentId: "agentA", agencyId: "A", providerProfileId: null });
const about = (listing: ListingFacts, responsibleProviderId: string): ConversationFacts => ({ seekerId: "seeker", responsibleProviderId, listing });

const privateManagers: Person[] = ["landlord"];
const agencyManagers: Person[] = ["agentA", "managerA", "ownerA"];

/** action, rule, and the only people allowed. Everybody else must be refused. */
const MATRIX: [string, (a: MaybeActor) => boolean, Person[]][] = [
  ["use a dashboard", can.canUseDashboard, signedIn],
  ["edit the seeker's profile", (a) => can.canEditProfile(a, "seeker"), ["seeker"]],
  ["create a listing for private profile 1", (a) => can.canCreateListing(a, { providerProfileId: "profile-1" }), ["landlord"]],
  ["create a listing for agency A", (a) => can.canCreateListing(a, { agencyId: "A" }), ["agentA", "colleagueA", "managerA", "ownerA"]],
  ["manage a private listing", (a) => can.canManageListing(a, privateListing("PUBLISHED")), privateManagers],
  ["manage an agency listing", (a) => can.canManageListing(a, agencyListing("PUBLISHED")), agencyManagers],
  ["see a published listing", (a) => can.canViewListing(a, privateListing("PUBLISHED")), everyone],
  ["see a private draft", (a) => can.canViewListing(a, privateListing("DRAFT")), [...privateManagers, "listingModerator"]],
  ["see an agency listing in review", (a) => can.canViewListing(a, agencyListing("PENDING_REVIEW")), [...agencyManagers, "listingModerator"]],
  ["see a suspended listing", (a) => can.canViewListing(a, privateListing("SUSPENDED")), [...privateManagers, "listingModerator"]],
  ["read the review queue", can.canReadReviewQueue, ["listingModerator"]],
  ["decide a private listing", (a) => can.canDecideListing(a, privateListing("PENDING_REVIEW")), ["listingModerator"]],
  ["decide an agency listing", (a) => can.canDecideListing(a, agencyListing("PENDING_REVIEW")), ["listingModerator"]],
  ["contact a private provider", (a) => can.canContactProvider(a, privateListing("PUBLISHED")), signedIn.filter((p) => p !== "landlord")],
  ["contact an agency", (a) => can.canContactProvider(a, agencyListing("PUBLISHED")), signedIn.filter((p) => !["agentA", "colleagueA", "managerA", "ownerA"].includes(p))],
  ["review agency A's public listing", (a) => can.canReviewListing(a, agencyListing("PUBLISHED")), signedIn.filter((p) => !["agentA", "colleagueA", "managerA", "ownerA"].includes(p))],
  ["see a listing whose agency is suspended", (a) => can.canViewListing(a, { ...agencyListing("PUBLISHED"), ownerSuspended: true }), [...agencyManagers, "listingModerator"]],
  ["contact a suspended agency", (a) => can.canContactProvider(a, { ...agencyListing("PUBLISHED"), ownerSuspended: true }), []],
  ["decide a new report", (a) => can.canActOnReport(a, { status: "OPEN", authorId: "seeker", appealedModeratorId: null }), ["communityModerator"]],
  ["decide an escalated report", (a) => can.canActOnReport(a, { status: "ESCALATED", authorId: "seeker", appealedModeratorId: null }), ["admin", "superAdmin"]],
  ["decide a report about their own post", (a) => can.canActOnReport(a, { status: "OPEN", authorId: a?.userId ?? "", appealedModeratorId: null }), []],
  ["decide an appeal against their own decision", (a) => can.canActOnReport(a, { status: "OPEN", authorId: "seeker", appealedModeratorId: a?.userId ?? "" }), []],
  ["open the reports area", (a) => can.reportQueues(a).length > 0, ["communityModerator", "admin", "superAdmin"]],
  ["suspend the seeker", (a) => can.canChangeUserStatus(a, { userId: "seeker", staffRoles: [] }), ["admin", "superAdmin"]],
  ["suspend an administrator", (a) => can.canChangeUserStatus(a, { userId: "admin", staffRoles: ["ADMIN"] }), ["superAdmin"]],
  ["suspend themselves", (a) => can.canChangeUserStatus(a, { userId: a?.userId ?? "", staffRoles: [] }), []],
  ["see the list of agencies", can.canViewAgencies, ["support", "admin", "superAdmin"]],
  ["suspend an agency", can.canManageAgencies, ["admin", "superAdmin"]],
  ["contact a provider about a draft", (a) => can.canContactProvider(a, privateListing("DRAFT")), []],
  ["read a private enquiry", (a) => can.canViewConversation(a, about(privateListing("PUBLISHED"), "landlord")), ["seeker", "landlord"]],
  ["read an agency enquiry", (a) => can.canViewConversation(a, about(agencyListing("PUBLISHED"), "agentA")), ["seeker", ...agencyManagers]],
  ["answer an agency enquiry", (a) => can.canActAsProvider(a, about(agencyListing("PUBLISHED"), "agentA")), agencyManagers],
  ["open agency A", (a) => can.canViewAgencyWorkspace(a, "A"), ["agentA", "colleagueA", "managerA", "ownerA"]],
  ["edit agency A", (a) => can.canEditAgency(a, "A"), ["ownerA"]],
  ["manage agents of agency A", (a) => can.canManageMember(a, "A", "AGENT"), ["managerA", "ownerA"]],
  ["manage managers of agency A", (a) => can.canManageMember(a, "A", "MANAGER"), ["ownerA"]],
  ["manage the owner of agency A", (a) => can.canManageMember(a, "A", "OWNER"), []],
  ["choose who handles agency A listings", (a) => can.canAssignAgent(a, "A"), ["managerA", "ownerA"]],
  ["choose who handles a private listing", (a) => can.canAssignAgent(a, null), []],
  ["see invitations of agency A", (a) => can.canViewInvitations(a, "A"), ["managerA", "ownerA"]],
  ["enter the staff area", can.canEnterStaffArea, ["listingModerator", "communityModerator", "verifier", "support", "admin", "superAdmin"]],
  ["view users", can.canViewUsers, ["support", "admin", "superAdmin"]],
  ["manage users", can.canManageUsers, ["admin", "superAdmin"]],
  ["read audit records", can.canReadAudit, ["admin", "superAdmin"]],
  ["moderate the community", can.canModerateCommunity, ["communityModerator"]],
  ["review verification evidence", can.canReviewVerification, ["verifier"]],
  ["grant a moderator role", (a) => can.canChangeStaffRole(a, "somebody", "LISTING_MODERATOR"), ["admin", "superAdmin"]],
  ["grant administrator access", (a) => can.canChangeStaffRole(a, "somebody", "ADMIN"), ["superAdmin"]],
  ["grant super administrator access", (a) => can.canChangeStaffRole(a, "somebody", "SUPER_ADMIN"), ["superAdmin"]],
];

describe.each(MATRIX)("%s", (_action, rule, allowed) => {
  it.each(everyone)("%s", (person) => expect(rule(PEOPLE[person])).toBe(allowed.includes(person)));
});

describe("conflicts of interest", () => {
  const moderator = { staffRoles: ["LISTING_MODERATOR" as const] };
  it.each([
    ["owner", { providers: [{ id: "profile-1", type: "PRIVATE_LANDLORD" as const }] }, privateListing("PENDING_REVIEW")],
    ["agency colleague", member("A", "AGENT"), agencyListing("PENDING_REVIEW")],
  ])("a moderator who is the listing's %s cannot decide it", (_who, link, listing) => {
    expect(can.canDecideListing(actor("both", { ...moderator, ...link }), listing)).toBe(false);
  });
  it("a moderator who created the listing cannot decide it, even after leaving the agency", () => {
    expect(can.canDecideListing(actor("agentA", moderator), agencyListing("PENDING_REVIEW"))).toBe(false);
  });
});

it("an agent loses agency listings and enquiries when the membership ends", () => {
  const former = actor("agentA");
  expect(can.canManageListing(former, agencyListing("DRAFT"))).toBe(false);
  expect(can.canViewListing(former, agencyListing("DRAFT"))).toBe(false);
  expect(can.canViewConversation(former, about(agencyListing("PUBLISHED"), "agentA"))).toBe(false);
});

it("nobody changes their own staff roles", () => {
  expect(can.canChangeStaffRole(PEOPLE.superAdmin, "superAdmin", "LISTING_MODERATOR")).toBe(false);
});

it("providers advertise only what their type allows", () => {
  expect(can.providerMayAdvertise("PRIVATE_LANDLORD", "RENT")).toBe(true);
  expect(can.providerMayAdvertise("PRIVATE_LANDLORD", "SALE")).toBe(false);
});
