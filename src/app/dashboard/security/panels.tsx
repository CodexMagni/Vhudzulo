"use client";
import QRCode from "qrcode";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { authClient, authMessage } from "@/lib/auth-client";

type Setup = { qr: string; secret: string; backupCodes: string[] };

export function TwoFactorPanel({ enabled, isStaff }: { enabled: boolean; isStaff: boolean }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function askPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setBusy(true);
    setProblem("");
    if (enabled) {
      const { error } = await authClient.twoFactor.disable({ password });
      if (!error) return window.location.reload();
      setProblem(authMessage(error));
    } else {
      const { data, error } = await authClient.twoFactor.enable({ password });
      if (error) setProblem(authMessage(error));
      else if (data.method === "totp") {
        setSetup({
          qr: await QRCode.toDataURL(data.totpURI, { margin: 1, width: 220 }),
          secret: new URL(data.totpURI).searchParams.get("secret") ?? "",
          backupCodes: data.backupCodes,
        });
      }
    }
    setBusy(false);
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    const code = String(new FormData(event.currentTarget).get("code")).replace(/\s/g, "");
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    if (!error) return window.location.assign("/dashboard/security");
    setProblem(error.status === 401 || error.status === 400 ? "That code is not right. Try the newest one in your app." : authMessage(error));
    setBusy(false);
  }

  return (
    <section className="panel max-w-xl">
      <h2 className="text-xl">Two-factor login</h2>
      <p className="mt-1 leading-7 text-mute">{enabled ? "On. You need a code from your authenticator app each time you log in." : "Off. Add a code from an authenticator app each time you log in."}</p>
      <div className="mt-5 space-y-4">
        {problem && <Notice tone="error">{problem}</Notice>}
        {setup ? (
          <>
            <div>
              <h3 className="font-medium">1. Scan this with your authenticator app</h3>
              {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser, so there is nothing to optimise */}
              <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} className="my-3 rounded-2xl" />
              <p className="text-sm">Or type this key: <code data-testid="totp-secret" className="break-all rounded bg-mist px-1.5 py-1">{setup.secret}</code></p>
            </div>
            <div>
              <h3 className="font-medium">2. Keep these backup codes somewhere safe</h3>
              <p className="text-sm text-mute">Each works once, if you lose your phone. They are shown only now.</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-mist p-4 font-mono text-sm">{setup.backupCodes.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
            <form method="post" onSubmit={confirm} className="space-y-4">
              <Field label="3. Enter the 6-digit code from the app" name="code" inputMode="numeric" autoComplete="one-time-code" required />
              <SubmitButton disabled={busy}>Turn on two-factor login</SubmitButton>
            </form>
          </>
        ) : (
          <form method="post" onSubmit={askPassword} className="space-y-4">
            {enabled && isStaff && <Notice>Turning this off closes the staff area for you until it is on again.</Notice>}
            <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
            <SubmitButton variant={enabled ? "danger" : "primary"} disabled={busy}>{enabled ? "Turn off two-factor login" : "Set up two-factor login"}</SubmitButton>
          </form>
        )}
      </div>
    </section>
  );
}

export function SessionsPanel() {
  const [message, setMessage] = useState("");
  return (
    <section className="panel max-w-xl">
      <h2 className="text-xl">Where you are logged in</h2>
      <p className="mt-1 leading-7 text-mute">Lost a phone, or used a shared computer? Log out everywhere except here.</p>
      {message && <div className="mt-4"><Notice>{message}</Notice></div>}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="quiet" onClick={async () => {
          const { error } = await authClient.revokeOtherSessions();
          setMessage(error ? authMessage(error) : "You are now logged out on all other devices.");
        }}>Log out other devices</Button>
        <Button variant="quiet" onClick={async () => { await authClient.signOut(); window.location.assign("/"); }}>Log out</Button>
      </div>
    </section>
  );
}
