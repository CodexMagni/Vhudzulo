const HOUR = 3_600_000;

/** Keeps the answer for an hour. Only for lists that are the same for everyone and hardly ever change. */
export function remember<T>(load: () => Promise<T>) {
  let kept: { value: Promise<T>; until: number } | null = null;
  return () => {
    if (!kept || kept.until < Date.now()) {
      const value = load();
      kept = { value, until: Date.now() + HOUR };
      // A failure is not remembered.
      value.catch(() => { kept = null; });
    }
    return kept.value;
  };
}
