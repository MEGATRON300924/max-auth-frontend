"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BadgeCheck, Clock3, Gift, LoaderCircle, RefreshCw, Search, ShieldCheck, XCircle } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { apiClient } from "@/lib/api/client";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/lib/hooks/useToast";
import { ApiError } from "@/lib/api/ApiError";
import type { MaxUser } from "@/types/api";

type UserSearchResponse = {
  users: MaxUser[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

type PlanGrant = {
  id: string;
  tier: "STUDENT" | "PLUS" | "PRO" | "ULTRA" | "ONE";
  reason: string | null;
  startsAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  grantedBy: string | null;
  active: boolean;
};

type GrantsResponse = {
  user: Pick<MaxUser, "id" | "username" | "fullName" | "displayName" | "subscriptionTier" | "isAdmin">;
  grants: PlanGrant[];
};

const planOptions = [
  { value: "ONE", label: "MAX One" },
  { value: "ULTRA", label: "MAX Ultra" },
  { value: "PRO", label: "MAX Pro" },
  { value: "PLUS", label: "MAX Plus" },
  { value: "STUDENT", label: "MAX Student" },
] as const;

function formatDate(value: string | null) {
  if (!value) return "No expiry";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function toIsoExpiry(value: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function sessionError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) {
    return "Your MAX Auth session could not be renewed. Sign out of MAX Auth, sign back in, and retry.";
  }
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

export default function AdminPlanGrantsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const [username, setUsername] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<MaxUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<MaxUser | null>(null);
  const [grantData, setGrantData] = useState<GrantsResponse | null>(null);
  const [tier, setTier] = useState<(typeof planOptions)[number]["value"]>("ONE");
  const [expiry, setExpiry] = useState("");
  const [reason, setReason] = useState("");
  const [loadingGrants, setLoadingGrants] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !user.isAdmin)) router.replace("/dashboard");
  }, [authLoading, user, router]);

  const loadGrants = useCallback(async (target: MaxUser) => {
    setLoadingGrants(true);
    setError(null);
    try {
      const data = await apiClient.get<GrantsResponse>(`/admin/users/${encodeURIComponent(target.id)}/plan-grants`);
      setGrantData(data);
    } catch (err) {
      setError(sessionError(err));
    } finally {
      setLoadingGrants(false);
    }
  }, []);

  const searchUser = async (event: React.FormEvent) => {
    event.preventDefault();
    const query = username.trim().replace(/^@/, "");
    if (!query) return;
    setSearching(true);
    setError(null);
    setSelectedUser(null);
    setGrantData(null);
    try {
      const result = await apiClient.get<UserSearchResponse>(`/admin/users?page=1&limit=10&search=${encodeURIComponent(query)}`);
      const exact = result.users.filter((candidate) => candidate.username.toLowerCase() === query.toLowerCase());
      const matches = exact.length ? exact : result.users;
      setSearchResults(matches);
      if (matches.length === 1 && matches[0].username.toLowerCase() === query.toLowerCase()) {
        setSelectedUser(matches[0]);
        await loadGrants(matches[0]);
      }
      if (!matches.length) setError(`No MAX account found for @${query}.`);
    } catch (err) {
      setError(sessionError(err));
    } finally {
      setSearching(false);
    }
  };

  const selectUser = async (target: MaxUser) => {
    setSelectedUser(target);
    setSearchResults([]);
    await loadGrants(target);
  };

  const grantPlan = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedUser) return;
    setSubmitting(true);
    setError(null);
    try {
      const expiresAt = toIsoExpiry(expiry);
      if (expiry && !expiresAt) throw new Error("Choose a valid expiry date.");
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) throw new Error("Expiry must be in the future.");
      await apiClient.post(`/admin/users/${encodeURIComponent(selectedUser.id)}/plan-grants`, {
        tier,
        ...(expiresAt ? { expiresAt } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      showToast({ title: "MAX plan granted", description: `@ ${selectedUser.username} now has a complimentary ${planOptions.find((p) => p.value === tier)?.label} entitlement.`.replace("@ ", "@"), variant: "success" });
      setExpiry("");
      setReason("");
      await loadGrants(selectedUser);
    } catch (err) {
      setError(sessionError(err));
      showToast({ title: "Plan grant failed", description: sessionError(err), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const revokeGrant = async (grant: PlanGrant) => {
    if (!selectedUser || !window.confirm(`Revoke this ${grant.tier.replaceAll("_", " ")} grant for @${selectedUser.username}?`)) return;
    setRevokingId(grant.id);
    try {
      await apiClient.delete(`/admin/users/${encodeURIComponent(selectedUser.id)}/plan-grants/${encodeURIComponent(grant.id)}`);
      showToast({ title: "Plan grant revoked", description: `The grant for @${selectedUser.username} has been revoked.`, variant: "success" });
      await loadGrants(selectedUser);
    } catch (err) {
      const message = sessionError(err);
      setError(message);
      showToast({ title: "Could not revoke plan", description: message, variant: "error" });
    } finally {
      setRevokingId(null);
    }
  };

  if (authLoading || !user?.isAdmin) {
    return <div className="flex min-h-[45vh] items-center justify-center text-sm text-ink-muted"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Checking administrator access…</div>;
  }

  return (
    <div className="space-y-7 pb-12">
      <PageHeader title="Grant a MAX plan" description="Give a user a paid plan without creating a billing transaction." />
      <div className="flex items-start gap-3 border border-brand-500/20 bg-brand-500/5 p-4 text-sm text-ink">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>Complimentary plan grants are recorded in MAX Auth and applied to the selected account's entitlements. They do not create a Paystack or other billing transaction.</p>
      </div>

      {error && <div role="alert" className="flex items-start gap-3 border border-danger/20 bg-danger-subtle p-4 text-sm text-danger"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><p>{error}</p></div>}

      <Card>
        <CardHeader><CardTitle>Find a MAX account</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={searchUser} className="flex flex-col gap-3 sm:flex-row">
            <label className="min-w-0 flex-1 text-sm font-medium text-ink">MAX username
              <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Enter exact username" autoComplete="off" className="mt-2 h-11 w-full rounded-xl border border-glass-border bg-base px-3 text-sm font-normal text-ink outline-none focus:border-brand-500" />
            </label>
            <div className="flex items-end"><Button type="submit" disabled={searching || !username.trim()}>{searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}Find user</Button></div>
          </form>
          {searchResults.length > 0 && <div className="divide-y divide-glass-border border border-glass-border">{searchResults.map((candidate) => <button type="button" key={candidate.id} onClick={() => void selectUser(candidate)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-glass-hover"><span><span className="block text-sm font-semibold text-ink">{candidate.fullName || candidate.displayName || candidate.username}</span><span className="mt-0.5 block text-xs text-ink-muted">@{candidate.username} · {candidate.email}</span></span><span className="text-xs font-medium text-brand-600">Select</span></button>)}</div>}
          {selectedUser && <div className="flex flex-col gap-2 border border-glass-border bg-base-raised p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-ink">{selectedUser.fullName || selectedUser.displayName || selectedUser.username}</p><p className="mt-1 text-xs text-ink-muted">@{selectedUser.username} · Current plan: {grantData?.user.subscriptionTier || selectedUser.subscriptionTier}</p></div><Badge variant="success">Account selected</Badge></div>}
        </CardContent>
      </Card>

      {selectedUser && <Card>
        <CardHeader><CardTitle>Plan details</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={grantPlan} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-ink">Plan
                <select value={tier} onChange={(event) => setTier(event.target.value as typeof tier)} className="mt-2 h-11 w-full rounded-xl border border-glass-border bg-base px-3 text-sm outline-none focus:border-brand-500">
                  {planOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-ink">Expiry (optional)
                <input type="datetime-local" value={expiry} onChange={(event) => setExpiry(event.target.value)} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} className="mt-2 h-11 w-full rounded-xl border border-glass-border bg-base px-3 text-sm outline-none focus:border-brand-500" />
              </label>
            </div>
            <label className="block text-sm font-medium text-ink">Reason (optional)
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={3} placeholder="e.g. Founder complimentary access, beta testing, or support resolution" className="mt-2 w-full resize-y rounded-xl border border-glass-border bg-base px-3 py-2.5 text-sm font-normal outline-none focus:border-brand-500" />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-ink-muted">This grant does not charge the user and can be revoked later.</p><Button type="submit" disabled={submitting}>{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}Grant {planOptions.find((p) => p.value === tier)?.label}</Button></div>
          </form>
        </CardContent>
      </Card>}

      {selectedUser && <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>Plan grant history</CardTitle><Button variant="secondary" size="sm" onClick={() => void loadGrants(selectedUser)} disabled={loadingGrants}><RefreshCw className={`h-4 w-4 ${loadingGrants ? "animate-spin" : ""}`} />Refresh</Button></div></CardHeader>
        <CardContent>
          {loadingGrants ? <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-muted"><LoaderCircle className="h-4 w-4 animate-spin" />Loading grants…</div> : !grantData?.grants.length ? <div className="py-8 text-center text-sm text-ink-muted">No plan grants have been recorded for this account.</div> : <div className="divide-y divide-glass-border">{grantData.grants.map((grant) => <div key={grant.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-ink">{planOptions.find((p) => p.value === grant.tier)?.label || grant.tier}</p><Badge variant={grant.active ? "success" : grant.revokedAt ? "danger" : "neutral"}>{grant.active ? "Active" : grant.revokedAt ? "Revoked" : "Expired / scheduled"}</Badge></div><p className="mt-1 text-xs text-ink-muted">Granted {formatDate(grant.createdAt)} · By @{grant.grantedBy || "system"}</p><p className="mt-1 flex items-center gap-1 text-xs text-ink-muted"><Clock3 className="h-3 w-3" />{grant.expiresAt ? `Expires ${formatDate(grant.expiresAt)}` : "No expiry"}</p>{grant.reason && <p className="mt-2 text-xs text-ink-muted">Reason: {grant.reason}</p>}</div>{grant.active && <Button size="sm" variant="danger" disabled={revokingId === grant.id} onClick={() => void revokeGrant(grant)}>{revokingId === grant.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}Revoke grant</Button>}</div>)}</div>}
        </CardContent>
      </Card>}

      <p className="text-xs leading-5 text-ink-faint">All grant and revoke actions are authorized by MAX Auth and written to the administrator audit log.</p>
    </div>
  );
}
