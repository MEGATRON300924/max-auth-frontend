"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, CreditCard, FlaskConical, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { apiClient } from "@/lib/api/client";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/lib/hooks/useToast";

type PaystackMode = {
  testModeEnabled: boolean;
  testCredentialsConfigured: boolean;
  testWebhookSecretConfigured: boolean;
  testPlansConfigured: boolean;
  testPlanOverridesConfigured?: boolean;
};

export default function AdminBillingPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState<PaystackMode | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !user.isAdmin)) router.replace("/dashboard");
  }, [authLoading, user, router]);

  const load = useCallback(async () => {
    if (!user?.isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      setMode(await apiClient.get<PaystackMode>("/admin/billing/paystack-mode"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load billing settings.");
    } finally {
      setLoading(false);
    }
  }, [user?.isAdmin]);

  useEffect(() => { void load(); }, [load]);

  const setTestMode = async (enabled: boolean) => {
    if (enabled && !window.confirm("Enable Paystack Test Mode? New checkouts will use test credentials. Live checkouts will stop using the live key until you switch back.")) return;
    if (!enabled && !window.confirm("Switch MAX Auth back to Paystack Live Mode? New checkouts may charge real money.")) return;
    setSaving(true);
    try {
      const result = await apiClient.patch<{ testModeEnabled: boolean; message: string }>("/admin/billing/paystack-mode", { testModeEnabled: enabled });
      setMode((current) => current ? { ...current, testModeEnabled: result.testModeEnabled } : current);
      showToast({ title: enabled ? "Test Mode enabled" : "Live Mode enabled", description: result.message, variant: "success" });
    } catch (err) {
      showToast({ title: "Could not change payment mode", description: err instanceof Error ? err.message : "Please check the test credentials and try again.", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user?.isAdmin) return <div className="flex min-h-[45vh] items-center justify-center text-sm text-ink-muted"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Checking administrator access…</div>;

  return (
    <div className="space-y-7 pb-12">
      <PageHeader title="Billing & payments" description="Control the Paystack environment used for new MAX Auth subscription checkouts." />
      {error && <div role="alert" className="flex gap-3 border border-danger/20 bg-danger-subtle p-4 text-sm text-danger"><AlertTriangle className="h-5 w-5 shrink-0" /><p>{error}</p></div>}
      <Card>
        <CardHeader><CardTitle>Paystack environment</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          {loading || !mode ? <div className="flex items-center gap-2 py-4 text-sm text-ink-muted"><LoaderCircle className="h-4 w-4 animate-spin" />Loading payment configuration…</div> : <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center border border-glass-border bg-base-raised">{mode.testModeEnabled ? <FlaskConical className="h-6 w-6 text-amber-600" /> : <CreditCard className="h-6 w-6 text-ink-muted" />}</span>
                <div><p className="font-semibold text-ink">Current mode</p><div className="mt-1"><Badge variant={mode.testModeEnabled ? "warning" : "success"}>{mode.testModeEnabled ? "TEST MODE" : "LIVE MODE"}</Badge></div></div>
              </div>
              <Button onClick={() => void setTestMode(!mode.testModeEnabled)} disabled={saving || ( !mode.testModeEnabled && !(mode.testCredentialsConfigured && mode.testPlansConfigured))}>
                {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : mode.testModeEnabled ? <CreditCard className="h-4 w-4" /> : <FlaskConical className="h-4 w-4" />}
                {mode.testModeEnabled ? "Switch to Live Mode" : "Enable Test Mode"}
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-2 border border-glass-border p-3 text-sm"><CheckCircle2 className={mode.testCredentialsConfigured ? "h-4 w-4 text-emerald-600" : "h-4 w-4 text-amber-600"} />Test secret key {mode.testCredentialsConfigured ? "configured" : "missing"}</div>
              <div className="flex items-center gap-2 border border-glass-border p-3 text-sm"><CheckCircle2 className={mode.testPlansConfigured ? "h-4 w-4 text-emerald-600" : "h-4 w-4 text-amber-600"} />Existing Paystack plan codes {mode.testPlansConfigured ? "available" : "missing"}</div>
              <div className="flex items-center gap-2 border border-glass-border p-3 text-sm"><CheckCircle2 className={mode.testWebhookSecretConfigured ? "h-4 w-4 text-emerald-600" : "h-4 w-4 text-amber-600"} />Webhook signing configured</div>
              <div className="flex items-center gap-2 border border-glass-border p-3 text-sm"><ShieldCheck className="h-4 w-4 text-emerald-600" />Test payments isolated from live entitlements</div>
            </div>
          </>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>How the switch works</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm leading-6 text-ink-muted">
          <p>Test Mode sends new checkouts through the Paystack test secret key. It reuses your existing Paystack plan codes by default; separate test plan-code overrides are optional if Paystack gives you different codes for Test Mode.</p>
          <p>Test and live transactions are tagged separately in the database. Test payments can be verified and recorded, but they do not change a customer's live MAX plan or grant live entitlements.</p>
          <p>Webhook signatures are checked against the matching test or live credentials. Keep the Paystack webhook configured for the corresponding environment.</p>
          <p className="font-medium text-ink">Switching modes affects new checkouts only. Existing transactions continue to be verified using the environment recorded when they were created.</p>
        </CardContent>
      </Card>
      <div className="flex justify-end"><Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh configuration</Button></div>
    </div>
  );
}
