"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/field";
import { useSubmit } from "@/components/use-submit";

export function ClosePanel({ id, closeAs }: { id: string; closeAs: "SOLD" | "RENTED" }) {
  const router = useRouter();
  const { busy, problem, send } = useSubmit();
  const done = closeAs === "SOLD" ? "sold" : "rented";
  async function close(outcome: string, text: string) {
    if (!window.confirm(`${text} It will leave the site at once, and it cannot be published again.`)) return;
    if (await send(`/api/properties/${id}/close`, "POST", { outcome })) { router.refresh(); window.scrollTo({ top: 0 }); }
  }
  return (
    <section className="panel space-y-4">
      <div><h2 className="text-xl">Close this listing</h2><p className="mt-1 leading-7 text-mute">Closed listings leave the site. You keep your enquiries and viewings.</p></div>
      {problem && <Notice tone="error">{problem}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} onClick={() => close(closeAs, `Mark this listing as ${done}?`)}>Mark as {done}</Button>
        <Button variant="danger" disabled={busy} onClick={() => close("WITHDRAWN", "Withdraw this listing?")}>Withdraw</Button>
      </div>
    </section>
  );
}
