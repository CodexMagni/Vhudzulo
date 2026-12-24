import Link from "@/components/link";
import type { MaybeActor } from "@/server/policies";
import { Logo } from "./logo";
import { ButtonLink } from "./ui/button";

export function Header({ actor }: { actor: MaybeActor }) {
  const link = "rounded-full px-4 py-2.5 text-sm font-medium hover:bg-mist";
  return (
    <header className="shell flex items-center justify-between py-4">
      <Logo />
      <nav aria-label="Site" className="flex items-center gap-1">
        <div className="hidden md:flex">
          <Link className={link} href="/search?category=SALE">Buy</Link>
          <Link className={link} href="/search?category=RENT">Rent</Link>
          <Link className={link} href="/search?category=DEVELOPMENT">Developments</Link>
          <Link className={link} href="/areas">Neighbourhoods</Link>
          <Link className={link} href="/provide/start">Advertise</Link>
        </div>
        {actor ? (
          <Link href="/dashboard" className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm font-medium shadow-sm">
            <span aria-hidden className="pine-fill grid size-9 place-items-center rounded-full text-white">{actor.name.charAt(0).toUpperCase()}</span>
            {actor.name.split(" ")[0]}
          </Link>
        ) : (
          <>
            <Link className={link} href="/login">Log in</Link>
            <ButtonLink href="/register" className="!min-h-11 !rounded-full !py-2 text-sm max-sm:hidden">Sign up</ButtonLink>
          </>
        )}
      </nav>
    </header>
  );
}
