"use client";
import { useState } from "react";
import { api } from "@/lib/api";

/** One request at a time, with its message and field errors ready to show. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function send<T>(url: string, method: Parameters<typeof api>[1], body: unknown = {}): Promise<T | null> {
    setBusy(true);
    setProblem("");
    setFields({});
    const result = await api<T>(url, method, body);
    setBusy(false);
    if (result.ok) return result.data;
    setProblem(result.message);
    setFields(result.fields);
    return null;
  }
  return { busy, problem, fields, send };
}

export const formText = (form: FormData, name: string) => String(form.get(name) ?? "");
