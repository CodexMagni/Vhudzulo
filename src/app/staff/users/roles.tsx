"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice } from "@/components/ui/field";
import { api } from "@/lib/api";

type Role = { role: string; label: string; held: boolean; allowed: boolean };

export function RoleSwitches({ userId, name, roles }: { userId: string; name: string; roles: Role[] }) {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState("");

  async function change(role: Role) {
    setBusy(role.role);
    setProblem("");
    const result = await api(`/api/staff/users/${userId}/roles`, "PUT", { role: role.role, granted: !role.held });
    if (!result.ok) setProblem(result.message);
    router.refresh();
    setBusy("");
  }
  return (
    <details className="mt-3">
      <summary className="inline-block min-h-11 cursor-pointer py-2 text-sm font-medium underline">Change staff roles</summary>
      {problem && <Notice tone="error">{problem}</Notice>}
      <fieldset className="mt-1 flex flex-wrap gap-x-6"><legend className="sr-only">Staff roles for {name}</legend>
        {roles.map((r) => (
          <label key={r.role} className={`flex min-h-11 items-center gap-2 text-sm ${r.allowed ? "" : "opacity-60"}`}>
            <input type="checkbox" className="size-5 accent-ink" checked={r.held} disabled={!r.allowed || busy !== ""} onChange={() => change(r)} />{r.label}
          </label>
        ))}
      </fieldset>
    </details>
  );
}
