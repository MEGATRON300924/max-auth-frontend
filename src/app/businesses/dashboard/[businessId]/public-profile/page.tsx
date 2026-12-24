"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Globe2, Save } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/useAuth";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/ApiError";

type Business = {
  id: string;
  displayName: string;
  handle: string;
  role: "OWNER" | "ADMINISTRATOR" | "MANAGER" | "MEMBER" | "VIEWER" | "DEVELOPER";
  description: string | null;
  publicProfileEnabled?: boolean;
  publicProfileTagline?: string | null;
  publicProfileMission?: string | null;
  publicProfileLaunchDate?: string | null;
  publicProfileServices?: string[];
  publicProfileSocialLinks?: Record<string, string> | null;
};

const fieldClass = "mt-2 w-full rounded-xl border border-glass-border bg-base px-4 py-3 text-sm text-ink outline-none transition focus:border-brand-500";
const labelClass = "block text-sm font-semibold text-ink";

export default function BusinessPublicProfileEditorPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = params.businessId;
  const { isAuthenticated } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [tagline, setTagline] = useState("");
  const [mission, setMission] = useState("");
  const [launchDate, setLaunchDate] = useState("");
  const [services, setServices] = useState("");
  const [website, setWebsite] = useState("");
  const [instagram, setInstagram] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!isAuthenticated || !businessId) return;
    let cancelled = false;
    void apiClient.get<{ business: Business }>(`/businesses/${encodeURIComponent(businessId)}`)
      .then(({ business: data }) => {
        if (cancelled) return;
        setBusiness(data);
        setEnabled(Boolean(data.publicProfileEnabled));
        setTagline(data.publicProfileTagline ?? "");
        setMission(data.publicProfileMission ?? "");
        setLaunchDate(data.publicProfileLaunchDate ? data.publicProfileLaunchDate.slice(0, 10) : "");
        setServices((data.publicProfileServices ?? []).join("\n"));
        setWebsite(data.publicProfileSocialLinks?.website ?? "");
        setInstagram(data.publicProfileSocialLinks?.instagram ?? "");
        setLinkedin(data.publicProfileSocialLinks?.linkedin ?? "");
      })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "We couldn't load this business profile."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isAuthenticated, businessId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    setSaving(true); setError(""); setNotice("");
    const socialLinks = Object.fromEntries([
      ["website", website.trim()], ["instagram", instagram.trim()], ["linkedin", linkedin.trim()],
    ].filter(([, value]) => Boolean(value))) as Record<string, string>;
    try {
      await apiClient.patch(`/businesses/${encodeURIComponent(businessId)}`, {
        publicProfileEnabled: enabled,
        publicProfileTagline: tagline.trim() || null,
        publicProfileMission: mission.trim() || null,
        publicProfileLaunchDate: launchDate || null,
        publicProfileServices: services.split("\n").map((item) => item.trim()).filter(Boolean),
        publicProfileSocialLinks: socialLinks,
      });
      setNotice(enabled ? "Your public business profile has been published." : "Your public business profile has been saved as unpublished.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't save your public profile.");
    } finally { setSaving(false); }
  }

  const canManage = business?.role === "OWNER" || business?.role === "ADMINISTRATOR";

  return (
    <div className="min-h-screen bg-base text-ink">
      <SiteHeader />
      <main className="mx-auto min-h-[70vh] max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link href={`/businesses/dashboard/${encodeURIComponent(businessId)}`} className="inline-flex items-center gap-2 text-sm font-semibold text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Business workspace</Link>
        <div className="mt-7">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-brand-600 dark:text-brand-400">MAX Business</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Public business profile</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-muted">Create the page customers and search engines can discover. Only the information you add to this public profile will be displayed.</p>
        </div>
        {loading ? <div className="mt-8 rounded-2xl border border-glass-border bg-base-raised p-8 text-sm text-ink-muted">Loading profile settings…</div> :
          error && !business ? <div role="alert" className="mt-8 rounded-2xl border border-red-500/30 bg-red-500/5 p-5 text-sm">{error}</div> :
          !canManage ? <div className="mt-8 rounded-2xl border border-glass-border bg-base-raised p-6 text-sm text-ink-muted">Only the business owner or an administrator can manage its public profile.</div> :
          business ? <>
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-glass-border bg-base-raised p-5 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-semibold">{business.displayName}</p><p className="mt-1 text-sm text-ink-muted">@{business.handle}</p></div>
              <Link href={`https://max-ai.name.ng/business/${encodeURIComponent(business.handle)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400"><Globe2 className="h-4 w-4" /> View public page</Link>
            </div>
            {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-sm">{error}</div>}
            {notice && <div role="status" className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">{notice}</div>}
            <form onSubmit={save} className="mt-6 space-y-5 rounded-3xl border border-glass-border bg-base-raised p-5 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-glass-border pb-5">
                <div><h2 className="font-display text-xl font-bold">Publishing</h2><p className="mt-1 text-sm text-ink-muted">Keep this off while editing. Publish when your information is ready.</p></div>
                <label className="flex shrink-0 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="h-4 w-4 accent-brand-600" /> Published</label>
              </div>
              <label className={labelClass}>Short tagline<input maxLength={180} value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="A concise description of what your business does" className={fieldClass} /></label>
              <label className={labelClass}>About / mission<textarea maxLength={1000} rows={5} value={mission} onChange={(event) => setMission(event.target.value)} placeholder="Tell customers about your business, its mission and what makes it useful." className={fieldClass} /></label>
              <label className={labelClass}>Business launch date<input type="date" value={launchDate} onChange={(event) => setLaunchDate(event.target.value)} className={fieldClass} /></label>
              <label className={labelClass}>Services or products <span className="font-normal text-ink-muted">(one per line, up to 12)</span><textarea rows={5} value={services} onChange={(event) => setServices(event.target.value)} placeholder={"Online marketplace\nDigital services\nCustomer support"} className={fieldClass} /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Website URL<input type="url" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" className={fieldClass} /></label>
                <label className={labelClass}>Instagram URL<input type="url" value={instagram} onChange={(event) => setInstagram(event.target.value)} placeholder="https://instagram.com/yourbusiness" className={fieldClass} /></label>
                <label className={labelClass}>LinkedIn URL<input type="url" value={linkedin} onChange={(event) => setLinkedin(event.target.value)} placeholder="https://linkedin.com/company/yourbusiness" className={fieldClass} /></label>
              </div>
              <div className="flex flex-col gap-3 border-t border-glass-border pt-5 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-xl text-xs leading-5 text-ink-faint">Your legal name, registration number, private contact details, team members and audit history are not included in the public profile.</p><Button type="submit" disabled={saving}><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save profile"}</Button></div>
            </form>
          </> : null}
      </main>
      <SiteFooter />
    </div>
  );
}
