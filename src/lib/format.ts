const rand = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 });

export function formatPrice(price: number, period: "MONTH" | "WEEK" | "DAY" | null) {
  // Always "R 1 250 000", whatever separators the server's language data uses.
  const amount = rand.formatToParts(price).filter((p) => p.type === "integer").map((p) => p.value).join(" ");
  return `R ${amount}${period ? ` / ${period.toLowerCase()}` : ""}`;
}

/** Times are stored in UTC and always shown in South African time. */
export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeZone: "Africa/Johannesburg" }).format(date);

export const formatDateTime = (date: Date) =>
  new Intl.DateTimeFormat("en-ZA", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Johannesburg" }).format(date);

/** PRIVATE_SELLER becomes "Private seller". */
export const label = (value: string) => {
  const words = value.toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Accepts only addresses inside this site, so a login link cannot send people elsewhere. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, "http://site.invalid");
    return url.origin === "http://site.invalid" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
