import { db } from "@/server/db";
import { sendMail } from "./email";

type Update = { subject: string; intro: string; label: string; path: string };

/**
 * Emails a person about their own records (NOTE-1). Call it after the change is saved: a mail server
 * that is down must not undo the change, so a failure is logged and not thrown.
 * Messages never contain what somebody wrote, an address or another person's contact details.
 */
export async function notify(userId: string, { subject, intro, label, path }: Update, { evenIfSuspended = false } = {}) {
  try {
    const user = await db.user.findFirst({ where: { id: userId, ...(!evenIfSuspended && { status: "ACTIVE" }) }, select: { email: true } });
    if (!user) return;
    await sendMail({
      to: user.email, subject, intro,
      action: { label, url: new URL(path, process.env.BETTER_AUTH_URL ?? "http://localhost:3000").href },
      outro: "You received this email because of activity on your Vhudzulo account.",
    });
  } catch (error) {
    console.error("An update email could not be sent:", error instanceof Error ? error.message : error);
  }
}
