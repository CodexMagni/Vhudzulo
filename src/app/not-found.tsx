import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="shell py-6">
      <Logo />
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-3xl">We could not find that page</h1>
        <p className="mt-3 text-mute">The address may be wrong, or the page may no longer be available.</p>
        <ButtonLink href="/" className="mt-7">Go to the home page</ButtonLink>
      </div>
    </main>
  );
}
