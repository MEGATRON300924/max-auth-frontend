"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, Mail, RefreshCw, Search, Users } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { apiClient } from "@/lib/api/client";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/hooks/useToast";

type Subscriber = {
  id: string;
  email: string;
  userType: "Newsletter";
  source: string;
  status: "ACTIVE" | "UNSUBSCRIBED";
  subscribedAt: string;
  unsubscribedAt: string | null;
};
type SubscriberPage = {
  subscribers: Subscriber[];
  stats: { total: number; active: number; unsubscribed: number };
  pagination: { page: number; limit: number; total: number; pages: number };
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function NewsletterAudiencePage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState<SubscriberPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "UNSUBSCRIBED">("ALL");

  useEffect(() => {
    if (!authLoading && (!user || !user.isAdmin)) router.replace("/dashboard");
  }, [authLoading, user, router]);

  const load = useCallback(async () => {
    if (!user?.isAdmin) return;
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: String(page), limit: "25" });
      if (search) query.set("search", search);
      if (status !== "ALL") query.set("status", status);
      setData(await apiClient.get<SubscriberPage>(`/admin/newsletter/subscribers?${query.toString()}`));
    } catch (error) {
      showToast({ title: "Unable to load Newsletter audience", description: error instanceof Error ? error.message : "Please try again.", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [user?.isAdmin, page, search, status, showToast]);

  useEffect(() => { void load(); }, [load]);

  if (authLoading || !user?.isAdmin) {
    return <div className="flex min-h-[45vh] items-center justify-center text-sm text-ink-muted"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Checking administrator access…</div>;
  }

  return <div className="space-y-7 pb-12">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <button onClick={() => router.push("/admin/broadcasts")} className="mb-3 inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Broadcast centre</button>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600"><Mail className="h-6 w-6" /></span>
          <div><p className="text-xs font-semibold uppercase tracking-widest text-brand-600">Audience management</p><h1 className="text-2xl font-semibold text-ink">Newsletter subscribers</h1></div>
        </div>
        <p className="mt-3 max-w-2xl text-sm text-ink-muted">A separate audience for people who signed up for MAX AI Ecosystem announcements without creating a MAX Auth account.</p>
      </div>
      <Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
    </div>

    <div className="grid gap-4 sm:grid-cols-3">
      <Card><CardContent><p className="text-sm text-ink-muted">Total subscribers</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{data?.stats.total ?? "—"}</p></CardContent></Card>
      <Card><CardContent><p className="text-sm text-ink-muted">Active</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{data?.stats.active ?? "—"}</p></CardContent></Card>
      <Card><CardContent><p className="text-sm text-ink-muted">Unsubscribed</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{data?.stats.unsubscribed ?? "—"}</p></CardContent></Card>
    </div>

    <Card>
      <div className="flex flex-col gap-4 border-b border-glass-border px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="font-semibold text-ink">Subscriber directory</h2><p className="mt-1 text-sm text-ink-muted">Newsletter-only records. These addresses are never added to the MAX Auth user table.</p></div>
        <div className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row">
          <form className="flex min-w-0 flex-1 gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <label className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" /><input value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Search email…" aria-label="Search subscriber email" className="h-10 w-full rounded-full border border-glass-border bg-base px-10 pr-4 text-sm text-ink outline-none focus:border-brand-500" /></label>
            <Button type="submit" size="sm">Search</Button>
          </form>
          <select aria-label="Filter subscriber status" value={status} onChange={event => { setPage(1); setStatus(event.target.value as typeof status); }} className="h-10 rounded-full border border-glass-border bg-base px-3 text-sm text-ink">
            <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="UNSUBSCRIBED">Unsubscribed</option>
          </select>
        </div>
      </div>
      {loading && !data ? <div className="flex items-center justify-center gap-2 px-5 py-16 text-sm text-ink-muted"><LoaderCircle className="h-4 w-4 animate-spin" />Loading subscribers…</div> : !data?.subscribers.length ? <div className="px-5 py-16 text-center"><Users className="mx-auto h-8 w-8 text-ink-faint" /><p className="mt-3 text-sm font-semibold text-ink">No subscribers found</p><p className="mt-1 text-sm text-ink-muted">Waitlist registrations will appear here.</p></div> : <>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-base/70 text-xs uppercase tracking-wide text-ink-muted"><tr><th className="px-5 py-3 font-medium">Email</th><th className="px-5 py-3 font-medium">User type</th><th className="px-5 py-3 font-medium">Source</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Subscribed</th></tr></thead>
            <tbody className="divide-y divide-glass-border">{data.subscribers.map(item => <tr key={item.id} className="hover:bg-glass-hover/60"><td className="px-5 py-4 font-medium text-ink">{item.email}</td><td className="px-5 py-4 text-ink-muted">{item.userType}</td><td className="px-5 py-4 text-ink-muted">{item.source}</td><td className="px-5 py-4"><Badge variant={item.status === "ACTIVE" ? "success" : "neutral"}>{item.status === "ACTIVE" ? "Active" : "Unsubscribed"}</Badge></td><td className="whitespace-nowrap px-5 py-4 text-ink-muted">{formatDate(item.subscribedAt)}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-glass-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-ink-muted">Showing {(data.pagination.page - 1) * data.pagination.limit + 1}–{Math.min(data.pagination.page * data.pagination.limit, data.pagination.total)} of {data.pagination.total}</p><div className="flex items-center gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</Button><span className="min-w-20 text-center text-xs text-ink-muted">Page {data.pagination.page} of {Math.max(1, data.pagination.pages)}</span><Button size="sm" variant="secondary" disabled={page >= data.pagination.pages || loading} onClick={() => setPage(value => value + 1)}>Next</Button></div></div>
      </>}
    </Card>
  </div>;
}
