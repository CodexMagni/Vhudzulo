type Failure = { ok: false; message: string; fields: Record<string, string> };

/** Calls Vhudzulo's own API and always returns a result instead of throwing. */
export async function api<T = unknown>(url: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body: unknown): Promise<{ ok: true; data: T } | Failure> {
  try {
    const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json();
    if (response.ok) return { ok: true, data };
    return { ok: false, message: data.message ?? "Something went wrong. Try again.", fields: data.fields ?? {} };
  } catch {
    return { ok: false, message: "We could not reach Vhudzulo. Check your connection and try again.", fields: {} };
  }
}
