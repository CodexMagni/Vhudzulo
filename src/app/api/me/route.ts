import { profileSchema } from "@/lib/validation/account";
import { handler, readBody } from "@/server/http/handler";
import { getOwnProfile, updateOwnProfile } from "@/server/services/account";

export const GET = handler(async ({ actor }) => ({
  profile: await getOwnProfile(actor),
  staffRoles: actor!.staffRoles, providers: actor!.providers, memberships: actor!.memberships,
}));

export const PATCH = handler(async ({ actor, request }) => {
  // Checked first, so a guest hears "log in" and not "fix these fields".
  await getOwnProfile(actor);
  return { profile: await updateOwnProfile(actor, await readBody(request, profileSchema)) };
});
