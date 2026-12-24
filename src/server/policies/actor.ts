import type { AgencyRole, ProviderType, StaffRoleName } from "@/generated/prisma/enums";

/**
 * The signed-in person, always loaded from the database for the current request.
 * Nothing in here ever comes from the browser.
 */
export type Actor = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  /** Staff roles that may be used now. Empty until two-factor login is on. */
  staffRoles: StaffRoleName[];
  /** True when the person holds a staff role but has not turned on two-factor login. */
  staffNeedsTwoFactor: boolean;
  providers: { id: string; type: ProviderType }[];
  /** Active memberships in active agencies only. */
  memberships: { agencyId: string; agencyName: string; role: AgencyRole }[];
};

/** null means a guest. */
export type MaybeActor = Actor | null;
