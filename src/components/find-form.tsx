import { Button } from "./ui/button";

export function FindForm({ query, label }: { query: string; label: string }) {
  return (
    <form className="my-5 flex max-w-xl gap-2">
      <label className="flex-1"><span className="sr-only">{label}</span><input name="q" defaultValue={query} maxLength={80} placeholder={label} className="min-h-12 w-full rounded-2xl border border-line bg-white px-4 placeholder:text-mute" /></label>
      <Button type="submit">Find</Button>
    </form>
  );
}
export const searchText = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim().slice(0, 80) : "");
