import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; intro: string; action?: { label: string; url: string }; outro: string };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderMail({ intro, action, outro }: Omit<Mail, "to" | "subject">) {
  const text = [intro, action && `${action.label}: ${action.url}`, outro, "Vhudzulo. Find a Place. Discover a Community."]
    .filter(Boolean).join("\n\n");
  const button = action
    ? `<p style="margin:28px 0"><a href="${escape(action.url)}" style="background:#17312d;color:#fff;padding:14px 24px;border-radius:14px;text-decoration:none;font-weight:600">${escape(action.label)}</a></p>
       <p style="font-size:13px;color:#5b6664">If the button does not work, copy this address:<br>${escape(action.url)}</p>`
    : "";
  const html = `<div style="background:#f3f4f5;padding:32px 16px;font-family:Segoe UI,Arial,sans-serif;color:#17312d">
<div style="max-width:480px;margin:auto;background:#fff;border-radius:20px;padding:32px">
<p style="font-size:20px;font-weight:700;margin-top:0">Vhudzulo</p><p style="line-height:1.6">${escape(intro)}</p>${button}
<p style="line-height:1.6;color:#5b6664">${escape(outro)}</p></div></div>`;
  return { text, html };
}

export async function sendMail(mail: Mail) {
  const { text, html } = renderMail(mail);
  const host = process.env.SMTP_HOST;

  if (!host) {
    // Never fall back silently on a real site: the messages contain sign-in links.
    if (process.env.NODE_ENV === "production" && process.env.MAIL_TO_DISK !== "true") {
      throw new Error("SMTP_HOST is not set");
    }
    const dir = path.resolve(/* turbopackIgnore: true */ process.env.MAIL_DIR ?? ".local/mail");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `${Date.now()}-${mail.to.replace(/[^a-z0-9.@-]/gi, "_")}.json`);
    await writeFile(file, JSON.stringify({ to: mail.to, subject: mail.subject, url: mail.action?.url, text }, null, 2));
    console.info(`Email saved to ${file}`);
    return;
  }

  const port = Number(process.env.SMTP_PORT ?? 587);
  await nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: port === 587,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  }).sendMail({ from: process.env.EMAIL_FROM, to: mail.to, subject: mail.subject, text, html });
}

export const sendVerification = (to: string, url: string) => sendMail({
  to, subject: "Confirm your email address",
  intro: "Welcome to Vhudzulo. Confirm your email address to start saving homes and contacting providers.",
  action: { label: "Confirm email", url },
  outro: "The link works for 1 hour. If you did not create this account, ignore this email.",
});

export const sendInvitation = (to: string, agency: string, role: string, url: string) => sendMail({
  to, subject: `Join ${agency} on Vhudzulo`,
  intro: `${agency} has invited you to join as ${role}. Use this same email address to log in or register.`,
  action: { label: "View invitation", url },
  outro: "The invitation works for 7 days. If you do not know this agency, ignore this email.",
});

export const sendPasswordReset = (to: string, url: string) => sendMail({
  to, subject: "Reset your password",
  intro: "Use the button to choose a new password. You will be signed out on every device.",
  action: { label: "Choose a new password", url },
  outro: "The link works for 1 hour. If you did not ask for this, ignore this email and your password stays the same.",
});
