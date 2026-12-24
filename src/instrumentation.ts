const HOUR = 3_600_000;

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { expireListings } = await import("@/server/services/expiry");
  const run = () => expireListings().catch((error) => console.error("Ended listings could not be closed:", error instanceof Error ? error.message : error));
  void run();
  setInterval(run, HOUR).unref();
}
