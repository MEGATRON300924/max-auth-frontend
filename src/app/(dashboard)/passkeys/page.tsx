"use client";

import { useCallback, useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { Fingerprint, KeyRound, Laptop, ShieldCheck, Trash2 } from "lucide-react";
import { AuthFeatureShell, GlassCard, FeatureRow, StatusPill } from "@/components/auth/AuthFeatureShell";
import { passkeyApi, type PasskeyRecord } from "@/lib/api/security";
import { ApiError } from "@/lib/api/ApiError";

function formatDate(value: string | null) {
  if (!value) return "Not used yet";
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function PasskeysPage() {
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await passkeyApi.list();
      setPasskeys(result.passkeys);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load your passkeys.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const addPasskey = async () => {
    setAdding(true);
    setError(null);
    try {
      if (!window.PublicKeyCredential || !navigator.credentials) throw new Error("This browser does not support passkeys. Try a current version of Chrome, Edge, Safari or Firefox.");
      const options = await passkeyApi.registrationOptions();
      const response = await startRegistration({ optionsJSON: options as unknown as Parameters<typeof startRegistration>[0]["optionsJSON"] });
      await passkeyApi.verifyRegistration(response as unknown as Record<string, unknown>, label.trim() || undefined);
      setLabel("");
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Passkey registration was cancelled or failed.");
    } finally { setAdding(false); }
  };

  const removePasskey = async (passkey: PasskeyRecord) => {
    if (!window.confirm(`Remove "${passkey.deviceLabel || "this passkey"}" from your MAX Account?`)) return;
    try {
      await passkeyApi.remove(passkey.id);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to remove this passkey.");
    }
  };

  return (
    <AuthFeatureShell title="Passkeys" description="Sign in securely with your device, without entering your password." eyebrow="Security">
      <GlassCard>
        <div className="space-y-4 p-5">
          <div className="flex items-start gap-3">
            <Fingerprint className="mt-1 h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">Add a passkey</h2>
              <p className="mt-1 text-xs leading-5 text-ink-muted">Use Face ID, Touch ID, Windows Hello, your Android screen lock, or a hardware security key.</p>
              <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={80} placeholder="Device name (optional)" className="mt-3 h-10 w-full rounded-lg border border-glass-border bg-base px-3 text-sm outline-none focus:border-ink-faint" />
              <button type="button" onClick={addPasskey} disabled={adding} className="mt-3 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{adding ? "Waiting for your device…" : "Add passkey"}</button>
            </div>
          </div>
        </div>
        <div className="border-t border-glass-border p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Your passkeys</h2><StatusPill>{passkeys.length} saved</StatusPill></div>
          {loading ? <p className="text-sm text-ink-muted">Loading passkeys…</p> : passkeys.length === 0 ? <p className="text-sm text-ink-muted">You haven't registered a passkey yet.</p> : (
            <div className="space-y-3">
              {passkeys.map((passkey) => (
                <div key={passkey.id} className="flex items-center gap-3 rounded-xl border border-glass-border p-3">
                  <Laptop className="h-5 w-5 shrink-0 text-ink-muted" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{passkey.deviceLabel || "MAX passkey"}</p><p className="mt-1 text-xs text-ink-muted">Added {formatDate(passkey.createdAt)} · Last used {formatDate(passkey.lastUsedAt)}</p></div>
                  <button type="button" onClick={() => removePasskey(passkey)} aria-label="Remove passkey" className="rounded-lg p-2 text-ink-muted transition hover:bg-glass-hover hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </GlassCard>
      <div className="mt-4 flex items-start gap-2 text-xs leading-5 text-ink-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Your biometric data and device PIN stay on your device. MAX stores only the public credential needed to verify your passkey.</div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-500">{error}</p>}
      <div className="mt-5"><FeatureRow icon={<KeyRound className="h-5 w-5" />} title="Password and recovery options" description="Your existing MAX Account password and recovery options remain available." action={<StatusPill>Enabled</StatusPill>} /></div>
    </AuthFeatureShell>
  );
}
