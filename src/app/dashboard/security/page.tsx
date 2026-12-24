import { requireActor } from "@/server/auth/session";
import { getOwnProfile } from "@/server/services/account";
import { SessionsPanel, TwoFactorPanel } from "./panels";

export const metadata = { title: "Security" };

export default async function SecurityPage() {
  const actor = await requireActor("/dashboard/security");
  const profile = await getOwnProfile(actor);
  return (
    <div className="space-y-5">
      <h1 className="text-3xl">Security</h1>
      <TwoFactorPanel enabled={Boolean(profile.twoFactorEnabled)} isStaff={actor.staffRoles.length > 0} />
      <SessionsPanel />
    </div>
  );
}
