import { requireActor } from "@/server/auth/session";
import { getOwnProfile } from "@/server/services/account";
import { ProfileForm } from "./form";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const p = await getOwnProfile(await requireActor("/dashboard/profile"));
  return (
    <>
      <h1 className="mb-5 text-3xl">Profile</h1>
      <ProfileForm email={p.email} initial={{ name: p.name, phone: p.phone ?? "", wantsToSearch: p.wantsToSearch, wantsToAdvertise: p.wantsToAdvertise, marketingEmails: p.marketingEmails }} />
    </>
  );
}
