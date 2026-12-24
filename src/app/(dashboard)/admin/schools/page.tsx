"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Clock3, LoaderCircle, RefreshCw, XCircle } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { tokenStore } from "@/lib/api/tokenStore";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/hooks/useToast";

type SchoolApplication = {
  id: string;
  name: string;
  slug: string;
  applicationContactEmail: string | null;
  applicationWebsite: string | null;
  applicationAddress: string | null;
  institutionType: string | null;
  verificationDocumentUrl: string | null;
  createdAt: string;
};

export default function AdminSchoolsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const [applications, setApplications] = useState<SchoolApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && (!user || !user.isAdmin)) router.replace("/dashboard");
  }, [authLoading, user, router]);

  const request = async (url: string, init?: RequestInit) => {
    const token = tokenStore.get();
    if (!token) throw new Error("Your MAX Auth session has expired. Sign in again.");
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...init?.headers,
      },
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.error?.message || payload?.message || payload?.error || "The school service could not complete this request.";
      throw new Error(typeof message === "string" ? message : "The school service could not complete this request.");
    }
    return payload;
  };

  const loadApplications = useCallback(async () => {
    if (!user?.isAdmin) return;
    setLoading(true);
    setError("");
    try {
      const payload = await request("/api/admin/schools");
      setApplications(Array.isArray(payload?.data) ? payload.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load school applications.");
    } finally {
      setLoading(false);
    }
  }, [user?.isAdmin]);

  useEffect(() => { void loadApplications(); }, [loadApplications]);

  const review = async (application: SchoolApplication, decision: "APPROVE" | "REJECT") => {
    const notes = decision === "REJECT"
      ? window.prompt("Add a reason for rejecting this school application (required):", "")
      : "";
    if (decision === "REJECT" && notes === null) return;
    if (decision === "REJECT" && !notes?.trim()) {
      showToast({ title: "A reason is required", description: "Provide a short explanation before rejecting this application.", variant: "error" });
      return;
    }
    const label = decision === "APPROVE" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${label} “${application.name}” as a school institution?`)) return;
    setBusyId(application.id);
    try {
      await request(`/api/admin/schools/${encodeURIComponent(application.id)}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, ...(notes?.trim() ? { notes: notes.trim() } : {}) }),
      });
      showToast({
        title: decision === "APPROVE" ? "School approved" : "School application rejected",
        description: decision === "APPROVE"
          ? "The school workspace is now active and this application will leave the pending queue."
          : "The application has been rejected and the decision has been recorded.",
        variant: "success",
      });
      await loadApplications();
    } catch (err) {
      showToast({ title: "School review failed", description: err instanceof Error ? err.message : "Please try again.", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || !user?.isAdmin) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm text-ink-muted"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Checking administrator access…</div>;
  }

  return (
    <div className="space-y-7 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <button onClick={() => router.push("/admin")} className="mb-4 inline-flex items-center gap-2 text-sm text-ink-muted transition hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to admin console</button>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-300"><Building2 className="h-6 w-6" /></span>
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">Restricted area</p><h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">School applications</h1></div>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-muted">Review and approve institution workspaces submitted to MAX AI for Schools. This is separate from MAX Business identity verification.</p>
        </div>
        <Button variant="secondary" onClick={() => void loadApplications()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
      </div>

      <Card><CardContent className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-base-raised text-ink-muted"><Clock3 className="h-5 w-5" /></span><div><p className="text-sm text-ink-muted">Pending institution reviews</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{applications.length}</p></div></CardContent></Card>

      {error && <div role="alert" className="rounded-2xl border border-danger/20 bg-danger-subtle p-4 text-sm text-danger"><p className="font-semibold">Couldn’t load school applications</p><p className="mt-1">{error}</p></div>}
      {loading && applications.length === 0 && !error && <div className="flex justify-center py-16 text-sm text-ink-muted"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Loading school applications…</div>}
      {!loading && !error && applications.length === 0 && <Card><CardContent className="py-12 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-ink-faint" /><h2 className="mt-3 font-semibold text-ink">No pending school applications</h2><p className="mt-1 text-sm text-ink-muted">All submitted school applications have been reviewed.</p></CardContent></Card>}

      <div className="space-y-4">
        {applications.map((application) => (
          <Card key={application.id}><CardContent className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-ink">{application.name}</h2><Badge variant="warning">Pending review</Badge></div><p className="mt-1 text-sm text-ink-muted">{application.institutionType || "Institution type not supplied"} · Submitted {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(application.createdAt))}</p><p className="mt-2 break-all text-xs text-ink-faint">School ID: {application.id}</p></div>
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div><span className="text-ink-muted">Contact email</span><p className="break-all text-ink">{application.applicationContactEmail || "Not provided"}</p></div>
              <div><span className="text-ink-muted">Address</span><p className="text-ink">{application.applicationAddress || "Not provided"}</p></div>
              <div><span className="text-ink-muted">Website</span>{application.applicationWebsite ? <a href={application.applicationWebsite} target="_blank" rel="noreferrer" className="block break-all text-brand-600 hover:underline">{application.applicationWebsite}</a> : <p className="text-ink">Not provided</p>}</div>
              <div><span className="text-ink-muted">Verification document</span>{application.verificationDocumentUrl ? <a href={application.verificationDocumentUrl} target="_blank" rel="noreferrer" className="block text-brand-600 hover:underline">View submitted document</a> : <p className="text-ink">Not provided</p>}</div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-glass-border pt-4">
              <Button size="sm" onClick={() => void review(application, "APPROVE")} disabled={busyId === application.id} isLoading={busyId === application.id}><CheckCircle2 className="h-4 w-4" /> Approve school</Button>
              <Button size="sm" variant="danger" onClick={() => void review(application, "REJECT")} disabled={busyId === application.id}><XCircle className="h-4 w-4" /> Reject</Button>
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
