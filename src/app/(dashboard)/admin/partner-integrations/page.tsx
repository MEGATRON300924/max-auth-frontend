"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Copy, ExternalLink, LoaderCircle, RefreshCw, ShieldCheck, XCircle, KeyRound } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { apiClient } from "@/lib/api/client";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/hooks/useToast";

type Status = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
type Application = {
  id: string;
  integrationName: string;
  websiteUrl: string;
  callbackUrl: string | null;
  connectorBaseUrl: string | null;
  description: string;
  requestedScopes: string[];
  approvedScopes: string[];
  status: Status;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  business: { businessId: string; displayName: string; legalName: string; email: string; websiteUrl: string | null; verificationStatus: string };
  requestedBy: { id: string; username: string; email: string };
};
type Credential = { id: string; clientId: string; clientSecret: string; shownOnce: true };
type OAuthCredential = { clientId: string; clientSecret: string; redirectUri: string; scopes: string[]; shownOnce: true };
type ReviewResult = { application: Application; credential?: Credential; oauth?: OAuthCredential };

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
function statusVariant(status: Status): "success" | "warning" | "danger" | "neutral" {
  if (status === "APPROVED") return "success";
  if (status === "PENDING") return "warning";
  if (status === "REJECTED") return "danger";
  return "neutral";
}

export default function PartnerIntegrationsAdminPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedScopes, setSelectedScopes] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [issued, setIssued] = useState<ReviewResult | null>(null);

  const isOwner = user?.username?.toLowerCase() === "zionopaaje" && user?.isAdmin === true;

  useEffect(() => {
    if (!authLoading && !isOwner) router.replace("/dashboard");
  }, [authLoading, isOwner, router]);

  const loadApplications = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    setError("");
    try {
      const result = await apiClient.get<{ applications: Application[] }>("/partner-integrations/admin/applications");
      setApplications(result.applications);
      setSelectedScopes((current) => {
        const next = { ...current };
        for (const item of result.applications) {
          if (!next[item.id]) next[item.id] = item.requestedScopes;
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load partner applications.");
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => { void loadApplications(); }, [loadApplications]);

  const toggleScope = (applicationId: string, scope: string, checked: boolean) => {
    setSelectedScopes((current) => {
      const existing = current[applicationId] ?? [];
      return { ...current, [applicationId]: checked ? [...existing, scope] : existing.filter((item) => item !== scope) };
    });
  };

  const review = async (application: Application, decision: "APPROVE" | "REJECT" | "SUSPEND") => {
    const scopes = selectedScopes[application.id] ?? [];
    if (decision === "APPROVE" && scopes.length === 0) {
      showToast({ title: "Select at least one scope", description: "Approve only the permissions this partner actually needs.", variant: "error" });
      return;
    }
    const reviewNote = decision === "APPROVE" ? "" : window.prompt(
      decision === "REJECT" ? "Reason for rejecting this partner application:" : "Reason for suspending this partner integration:",
      ""
    );
    if (decision !== "APPROVE" && reviewNote === null) return;
    if (decision !== "APPROVE" && !(reviewNote || "").trim()) {
      showToast({ title: "A reason is required", description: "Add a short explanation before continuing.", variant: "error" });
      return;
    }
    const action = decision === "APPROVE" ? "approve" : decision === "REJECT" ? "reject" : "suspend";
    if (!window.confirm(`Are you sure you want to ${action} “${application.integrationName}” for ${application.business.displayName}?`)) return;

    setBusyId(application.id);
    try {
      const result = await apiClient.patch<ReviewResult>(
        `/partner-integrations/admin/applications/${encodeURIComponent(application.id)}/review`,
        { decision, approvedScopes: decision === "APPROVE" ? scopes : [], ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}) }
      );
      if (decision === "APPROVE" && result.credential && result.oauth) {
        setIssued(result);
      } else {
        showToast({ title: decision === "REJECT" ? "Partner application rejected" : "Partner integration suspended", description: `${application.integrationName} has been updated.`, variant: "success" });
      }
      await loadApplications();
    } catch (err) {
      showToast({ title: "Review action failed", description: err instanceof Error ? err.message : "Please try again.", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast({ title: `${label} copied`, description: "Store this value in the partner's secret manager.", variant: "success" });
    } catch {
      showToast({ title: "Copy failed", description: "Select and copy the value manually.", variant: "error" });
    }
  };

  if (authLoading || !isOwner) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm text-ink-muted"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Checking platform-owner access…</div>;
  }

  return (
    <div className="space-y-7 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <button onClick={() => router.push("/admin")} className="mb-4 inline-flex items-center gap-2 text-sm text-ink-muted transition hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to admin console</button>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-300"><ShieldCheck className="h-6 w-6" /></span>
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">Primary owner only</p><h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Partner integrations</h1></div>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-muted">Review partner companies, grant narrowly scoped access, issue credentials once, and suspend integrations when required. Backend authorization remains authoritative.</p>
        </div>
        <Button variant="secondary" onClick={() => void loadApplications()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {(["PENDING", "APPROVED", "SUSPENDED"] as Status[]).map((status) => (
          <Card key={status}><CardContent><p className="text-sm text-ink-muted">{status === "PENDING" ? "Awaiting review" : status === "APPROVED" ? "Approved partners" : "Suspended partners"}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{applications.filter((item) => item.status === status).length}</p></CardContent></Card>
        ))}
      </div>

      {error && <div role="alert" className="rounded-2xl border border-danger/20 bg-danger-subtle p-4 text-sm text-danger"><strong>Unable to load applications</strong><p className="mt-1">{error}</p></div>}

      {loading && applications.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-muted"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading partner applications…</div>
      ) : applications.length === 0 ? (
        <Card><CardContent className="py-16 text-center"><Building2 className="mx-auto h-8 w-8 text-ink-faint"/><p className="mt-3 font-semibold text-ink">No partner applications yet</p><p className="mt-1 text-sm text-ink-muted">Approved MAX Businesses will appear here when they apply through MAX Developers.</p></CardContent></Card>
      ) : (
        <div className="space-y-4">
          {applications.map((application) => (
            <Card key={application.id}>
              <CardContent className="space-y-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-ink">{application.integrationName}</h2><Badge variant={statusVariant(application.status)}>{application.status.toLowerCase()}</Badge></div>
                    <p className="mt-1 text-sm text-ink-muted">{application.business.displayName} · {application.business.legalName}</p>
                    <p className="mt-1 text-xs text-ink-faint">Business ID: {application.business.businessId} · Requested by @{application.requestedBy.username} · {dateLabel(application.createdAt)}</p>
                  </div>
                  <a href={application.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-sm text-brand-600 hover:underline dark:text-brand-300">Company website <ExternalLink className="h-3.5 w-3.5"/></a>
                </div>
                <p className="text-sm leading-6 text-ink-muted">{application.description}</p>
                <div className="grid gap-3 rounded-xl bg-base p-4 sm:grid-cols-2">
                  <div><p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">OAuth callback</p><p className="mt-1 break-all text-sm text-ink">{application.callbackUrl || "Not supplied"}</p></div>
                  <div><p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Partner connector</p><p className="mt-1 break-all text-sm text-ink">{application.connectorBaseUrl || "Not supplied"}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Business verification</p><p className="mt-1 text-sm text-ink">{application.business.verificationStatus}</p></div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">{application.status === "PENDING" ? "Requested permissions — select what to approve" : "Approved permissions"}</p>
                  <div className="flex flex-wrap gap-2">
                    {application.requestedScopes.map((scope) => {
                      const checked = (selectedScopes[application.id] ?? application.approvedScopes).includes(scope);
                      return application.status === "PENDING" ? (
                        <label key={scope} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-glass-border px-3 py-2 text-xs text-ink">
                          <input type="checkbox" checked={checked} onChange={(event) => toggleScope(application.id, scope, event.target.checked)} />
                          {scope}
                        </label>
                      ) : <Badge key={scope} variant={application.approvedScopes.includes(scope) ? "success" : "neutral"}>{scope}</Badge>;
                    })}
                  </div>
                </div>
                {application.reviewNote && <div className="rounded-xl border border-glass-border p-3 text-sm text-ink-muted"><strong className="text-ink">Review note:</strong> {application.reviewNote}</div>}
                <div className="flex flex-wrap gap-2 border-t border-glass-border pt-4">
                  {application.status === "PENDING" && <>
                    <Button size="sm" onClick={() => void review(application, "APPROVE")} disabled={busyId === application.id || (selectedScopes[application.id] ?? application.requestedScopes).length === 0}>
                      {busyId === application.id ? <LoaderCircle className="h-4 w-4 animate-spin"/> : <CheckCircle2 className="h-4 w-4"/>} Approve partner
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => void review(application, "REJECT")} disabled={busyId === application.id}><XCircle className="h-4 w-4"/> Reject</Button>
                  </>}
                  {application.status === "APPROVED" && <Button size="sm" variant="danger" onClick={() => void review(application, "SUSPEND")} disabled={busyId === application.id}><ShieldCheck className="h-4 w-4"/> Suspend integration</Button>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {issued && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="issued-title">
          <div className="w-full max-w-2xl rounded-3xl border border-glass-border bg-base p-6 shadow-2xl">
            <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><KeyRound className="h-5 w-5"/></span><div><h2 id="issued-title" className="text-lg font-semibold text-ink">Partner approved — save credentials now</h2><p className="mt-1 text-sm leading-6 text-ink-muted">These secrets are displayed once. Copy them into the partner's secret manager. Do not send them through email, chat, or frontend code.</p></div></div>
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-glass-border p-4"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-ink">MAX Partner API credential</p><Button size="sm" variant="secondary" onClick={() => void copy(`Client ID: ${issued.credential!.clientId}\nClient Secret: ${issued.credential!.clientSecret}`, "Partner credential")}><Copy className="h-3.5 w-3.5"/> Copy</Button></div><p className="mt-2 break-all text-xs text-ink-muted">Client ID: {issued.credential?.clientId}</p><p className="mt-2 break-all font-mono text-xs text-ink">{issued.credential?.clientSecret}</p></div>
              <div className="rounded-xl border border-glass-border p-4"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-ink">MAX Auth OAuth client</p><Button size="sm" variant="secondary" onClick={() => void copy(`Client ID: ${issued.oauth!.clientId}\nClient Secret: ${issued.oauth!.clientSecret}\nRedirect URI: ${issued.oauth!.redirectUri}\nScopes: ${issued.oauth!.scopes.join(" ")}`, "OAuth credentials")}><Copy className="h-3.5 w-3.5"/> Copy</Button></div><p className="mt-2 break-all text-xs text-ink-muted">Client ID: {issued.oauth?.clientId}</p><p className="mt-2 break-all font-mono text-xs text-ink">{issued.oauth?.clientSecret}</p><p className="mt-2 break-all text-xs text-ink-muted">Callback: {issued.oauth?.redirectUri}</p><p className="mt-1 text-xs text-ink-muted">Scopes: {issued.oauth?.scopes.join(", ")}</p></div>
            </div>
            <div className="mt-5 flex justify-end"><Button onClick={() => setIssued(null)}>I have saved both credentials</Button></div>
          </div>
        </div>
      )}
    </div>
  );
}
