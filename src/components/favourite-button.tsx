"use client";
import { Heart } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

/** Saves or removes a home. Guests are asked to log in and come back to the same page. */
export function FavouriteButton({ reference, title, saved, signedIn, className = "" }: { reference: string; title: string; saved: boolean; signedIn: boolean; className?: string }) {
  const router = useRouter();
  const path = usePathname();
  const [on, setOn] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function toggle() {
    if (!signedIn) return router.push(`/login?next=${encodeURIComponent(path + window.location.search)}`);
    setBusy(true);
    setProblem("");
    setOn(!on);
    const result = await api(`/api/properties/${reference}/favourite`, on ? "DELETE" : "PUT", {});
    if (result.ok) router.refresh();
    else { setOn(on); setProblem(result.message); }
    setBusy(false);
  }
  return (
    <>
      <button type="button" onClick={toggle} disabled={busy} aria-pressed={on} aria-label={`Save ${title}`} className={`grid size-12 place-items-center rounded-full ${className}`}>
        <Heart className={`size-5 ${on ? "fill-current" : ""}`} aria-hidden />
      </button>
      {problem && <p role="alert" className="absolute right-0 top-full z-10 mt-1 w-56 rounded-xl bg-white px-3 py-2 text-sm text-danger shadow">{problem}</p>}
    </>
  );
}
