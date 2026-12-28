"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Link2, RefreshCw, Shield, Unlink, Clock3, Music2, House, MessageSquare, FileText } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useAsyncData } from "@/lib/hooks/useAsyncData";
import { useToast } from "@/lib/hooks/useToast";
import { connectedAccountsApi } from "@/lib/api/security";
import { ApiError } from "@/lib/api/ApiError";
import type { ConnectedAccount, ConnectedProvider } from "@/types/api";
import { GoogleConnectButton } from "@/components/auth/GoogleConnectButton";
import { MaxHomeConnector } from "@/components/connected-apps/MaxHomeConnector";

const futureProviders: { id: string; name: string; description: string }[] = [
  { id: "whatsapp", name: "WhatsApp Business", description: "Connect business messaging, approved templates and conversations." },
  { id: "paystack", name: "Paystack", description: "Connect merchant transactions and payment workflows securely." },
  { id: "zoom", name: "Zoom", description: "Manage meetings, recordings and transcripts." },
  { id: "figma", name: "Figma", description: "Access design files, projects and comments." },
  { id: "canva", name: "Canva", description: "Create, find and export designs and assets." },
  { id: "hubspot", name: "HubSpot", description: "Manage CRM contacts, companies, deals and tickets." },
  { id: "gitlab", name: "GitLab", description: "Connect repositories, merge requests, issues and CI pipelines." },
  { id: "vercel", name: "Vercel", description: "Connect projects, deployments, build logs and domains." },
  { id: "supabase", name: "Supabase", description: "Connect projects, database schemas and authorised operations." },
  { id: "render", name: "Render", description: "Connect services, deploys, logs and infrastructure." },
  { id: "cloudflare", name: "Cloudflare", description: "Connect DNS zones, Workers and infrastructure." },
  { id: "google_classroom", name: "Google Classroom", description: "Connect courses, coursework and assignments." },
  { id: "moodle", name: "Moodle", description: "Connect courses, learning resources and activities." },
];


function ConnectionStatusBadge({ account }: { account: ConnectedAccount }) {
  if (account.status === "REAUTH_REQUIRED") {
    const reason = account.statusReason === "refresh_token_missing"
      ? "Reconnect to restore secure access"
      : account.statusReason === "refresh_token_invalid"
        ? "Provider authorization expired"
        : "Authorization needs attention";
    return <Badge variant="warning" title={reason}>Reconnect required</Badge>;
  }
  return <Badge variant="success"><CheckCircle2 className="h-3.5 w-3.5" />Connected</Badge>;
}

function expiryLabel(value: string | null) {
  if (!value) return "Token status unavailable";
  const ms = new Date(value).getTime() - Date.now();
  if (ms <= 0) return "Access token expired";
  const minutes = Math.ceil(ms / 60000);
  return minutes < 60 ? `Access token refreshes in about ${minutes} min` : `Access token refreshes in about ${Math.ceil(minutes / 60)} hr`;
}

export default function ConnectedAppsPage() {
  const { showToast } = useToast();
  const accounts = useAsyncData(() => connectedAccountsApi.list().then((r) => r.accounts));
  const [notice, setNotice] = useState<string | null>(null);
  const [unlinkId, setUnlinkId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const google = useMemo(() => accounts.data?.find((a) => a.provider === "GOOGLE") ?? null, [accounts.data]);
  const googleScopes = new Set(google?.scope?.split(/\s+/).filter(Boolean));
  const googleCalendarConnected = googleScopes.has("https://www.googleapis.com/auth/calendar.events");
  const googleDriveConnected = googleScopes.has("https://www.googleapis.com/auth/drive.file");
  const googleGmailConnected = googleScopes.has("https://www.googleapis.com/auth/gmail.modify");
  const googleTasksConnected = googleScopes.has("https://www.googleapis.com/auth/tasks");
  const googleContactsConnected = googleScopes.has("https://www.googleapis.com/auth/contacts.readonly");
  const googleYouTubeConnected = googleScopes.has("https://www.googleapis.com/auth/youtube.readonly");
  const spotify = useMemo(() => accounts.data?.find((a) => a.provider === "SPOTIFY") ?? null, [accounts.data]);
  const youtubeMusic = useMemo(() => accounts.data?.find((a) => a.provider === "YOUTUBE_MUSIC") ?? null, [accounts.data]);
  const discord = useMemo(() => accounts.data?.find((a) => a.provider === "DISCORD") ?? null, [accounts.data]);
  const slack = useMemo(() => accounts.data?.find((a) => a.provider === "SLACK") ?? null, [accounts.data]);
  const notion = useMemo(() => accounts.data?.find((a) => a.provider === "NOTION") ?? null, [accounts.data]);
  const linear = useMemo(() => accounts.data?.find((a) => a.provider === "LINEAR") ?? null, [accounts.data]);
  const trello = useMemo(() => accounts.data?.find((a) => a.provider === "TRELLO") ?? null, [accounts.data]);
  const microsoft = useMemo(() => accounts.data?.find((a) => a.provider === "MICROSOFT") ?? null, [accounts.data]);
  const github = useMemo(() => accounts.data?.find((a) => a.provider === "GITHUB") ?? null, [accounts.data]);
  const x = useMemo(() => accounts.data?.find((a) => a.provider === "X") ?? null, [accounts.data]);
  const instagram = useMemo(() => accounts.data?.find((a) => a.provider === "INSTAGRAM") ?? null, [accounts.data]);
  const tiktok = useMemo(() => accounts.data?.find((a) => a.provider === "TIKTOK") ?? null, [accounts.data]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("spotify");
    const googleConnect = params.get("connect") === "google";
    const googleCalendarResult = params.get("google_calendar");
    const youtubeMusicResult = params.get("youtube_music");
    const discordResult = params.get("discord");
    const slackResult = params.get("slack");
    const notionResult = params.get("notion");
    const linearResult = params.get("linear");
    const trelloResult = params.get("trello");
    const microsoftResult = params.get("microsoft");
    const githubResult = params.get("github");
    const xResult = params.get("x");
    const instagramResult = params.get("instagram");
    const tiktokResult = params.get("tiktok");
    if (result === "connected") {
      showToast({ title: "Spotify connected", description: "Your Spotify account is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (result === "error") {
      showToast({ title: "Spotify connection failed", description: "Spotify could not be connected. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (microsoftResult === "connected") {
      showToast({ title: "Microsoft connected", description: "Your Microsoft account and approved Microsoft 365 services are now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (microsoftResult === "error") {
      showToast({ title: "Microsoft connection failed", description: "Microsoft could not be connected. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (trelloResult === "connected") { showToast({ title: "Trello connected", description: "Your Trello account is now linked to MAX.", variant: "success" }); accounts.refetch(); window.history.replaceState({}, "", "/connected-apps"); }
    else if (trelloResult === "error") { showToast({ title: "Trello connection failed", description: "Trello could not be connected. Check the Trello app configuration and try again.", variant: "error" }); window.history.replaceState({}, "", "/connected-apps"); }
    if (linearResult === "connected") {
      showToast({ title: "Linear connected", description: "Your Linear account is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (linearResult === "error") {
      showToast({ title: "Linear connection failed", description: "Linear could not be connected. Check the Linear OAuth configuration and try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (notionResult === "connected") {
      showToast({ title: "Notion connected", description: "Your Notion workspace is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (notionResult === "error") {
      showToast({ title: "Notion connection failed", description: "Notion could not be connected. Check the Notion OAuth configuration and try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (slackResult === "connected") {
      showToast({ title: "Slack connected", description: "Your Slack workspace is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (slackResult === "error") {
      showToast({ title: "Slack connection failed", description: "Slack could not be connected. Check the Slack app configuration and try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (discordResult === "connected") {
      showToast({ title: "Discord connected", description: "Your Discord account is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (discordResult === "error") {
      showToast({ title: "Discord connection failed", description: "Discord could not be connected. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (xResult === "connected") {
      showToast({ title: "X connected", description: "Your X account is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (xResult === "error") {
      showToast({ title: "X connection failed", description: "X could not be connected. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (instagramResult === "connected") { showToast({ title: "Instagram connected", description: "Your Instagram account is now linked to MAX.", variant: "success" }); accounts.refetch(); window.history.replaceState({}, "", "/connected-apps"); } else if (instagramResult === "error") { showToast({ title: "Instagram connection failed", description: "Instagram could not be connected. You can try again.", variant: "error" }); window.history.replaceState({}, "", "/connected-apps"); }
    if (tiktokResult === "connected") { showToast({ title: "TikTok connected", description: "Your TikTok account is now linked to MAX.", variant: "success" }); accounts.refetch(); window.history.replaceState({}, "", "/connected-apps"); } else if (tiktokResult === "error") { showToast({ title: "TikTok connection failed", description: "TikTok could not be connected. You can try again.", variant: "error" }); window.history.replaceState({}, "", "/connected-apps"); }
    if (githubResult === "connected") {
      showToast({ title: "GitHub connected", description: "Your GitHub account is now linked to MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (githubResult === "error") {
      showToast({ title: "GitHub connection failed", description: "GitHub could not be connected. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (googleCalendarResult === "connected") {
      showToast({ title: "Google services connected", description: "MAX can now use the Google services and permissions you approved.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (googleCalendarResult === "error") {
      showToast({ title: "Google connection failed", description: "Google services could not be connected. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (youtubeMusicResult === "connected") {
      showToast({ title: "YouTube Music connected", description: "Your Google account is linked for YouTube-powered music discovery in MAX.", variant: "success" });
      accounts.refetch();
      window.history.replaceState({}, "", "/connected-apps");
    } else if (youtubeMusicResult === "error") {
      showToast({ title: "YouTube Music connection failed", description: "Google could not connect YouTube Music. You can safely try again.", variant: "error" });
      window.history.replaceState({}, "", "/connected-apps");
    }
    if (googleConnect) {
      window.history.replaceState({}, "", "/connected-apps");
      showToast({ title: "Connect Google", description: "Choose your Google account below to link it to MAX.", variant: "success" });
      setTimeout(() => document.getElementById("google-connect")?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    }
    if (params.get("connect") === "linear") {
      window.history.replaceState({}, "", "/connected-apps");
      void connectLinear();
    }
    if (params.get("connect") === "notion") {
      window.history.replaceState({}, "", "/connected-apps");
      void connectNotion();
    }
    if (params.get("connect") === "spotify") {
      window.history.replaceState({}, "", "/connected-apps");
      void connectSpotify();
    }
  }, []);

  async function connectNotion() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.notionConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Could not start Notion connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }
  async function connectTrello() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.trelloConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Could not start Trello connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectLinear() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.linearConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Could not start Linear connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }
  async function connectSlack() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.slackConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Couldn't start Slack connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectDiscord() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.discordConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Couldn't start Discord connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectMicrosoft() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.microsoftConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Microsoft connection could not start", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectX() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.xConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Couldn't start X connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectInstagram() { try { const { authorizationUrl } = await connectedAccountsApi.instagramConnect(); window.location.assign(authorizationUrl); } catch (err) { showToast({ title: "Couldn't start Instagram connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" }); } }
  async function connectTikTok() { try { const { authorizationUrl } = await connectedAccountsApi.tiktokConnect(); window.location.assign(authorizationUrl); } catch (err) { showToast({ title: "Couldn't start TikTok connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" }); } }

  async function connectGithub() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.githubConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Couldn't start GitHub connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectSpotify() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.spotifyConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Couldn't start Spotify connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function connectYouTubeMusic() {
    try {
      const { authorizationUrl } = await connectedAccountsApi.youTubeMusicConnect();
      window.location.assign(authorizationUrl);
    } catch (err) {
      showToast({ title: "Couldn't start YouTube Music connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    }
  }

  async function refreshTikTok() {
    setBusy(true);
    try {
      await connectedAccountsApi.tiktokRefresh();
      await accounts.refetch();
      showToast({ title: "TikTok connection refreshed", variant: "success" });
    } catch (err) {
      showToast({ title: "TikTok needs attention", description: err instanceof ApiError ? err.message : "Please reconnect TikTok.", variant: "error" });
      await accounts.refetch();
    } finally {
      setBusy(false);
    }
  }

  async function refreshSpotify() {
    setBusy(true);
    try {
      await connectedAccountsApi.spotifyRefresh();
      await accounts.refetch();
      showToast({ title: "Spotify connection refreshed", variant: "success" });
    } catch (err) {
      showToast({
        title: "Spotify needs attention",
        description: err instanceof ApiError ? err.message : "Please reconnect Spotify.",
        variant: "error",
      });
      await accounts.refetch();
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    if (!unlinkId) return;
    setBusy(true);
    try {
      await connectedAccountsApi.unlink(unlinkId);
      setUnlinkId(null);
      await accounts.refetch();
      showToast({ title: "Account unlinked", description: "The third-party connection has been removed from MAX.", variant: "success" });
    } catch (err) {
      showToast({ title: "Couldn't unlink account", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Connected Apps" description="Control third-party services connected to your MAX Account." />

      <MaxHomeConnector />

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#4285F4]/10 text-[#4285F4]">
            <House className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink">Google Home &amp; Assistant</p>
              <Badge variant="neutral">In development</Badge>
            </div>
            <p className="mt-1 text-xs text-ink-faint">
              Bring supported Google Home devices into MAX Home and let Google Assistant control supported MAX Home devices.
              The two-way connection is being built; setup and connection status will appear here when Google's authorisation is ready.
            </p>
          </div>
          <a
            href="https://home.max-ai.name.ng"
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center justify-center rounded-full border border-ink/10 px-4 py-2 text-xs font-semibold text-ink transition hover:bg-ink/5"
          >
            Open MAX Home
          </a>
        </CardContent>
      </Card>

      {notice && <div className="rounded-2xl border border-warning/20 bg-warning/5 p-4 text-sm text-ink-muted">{notice}</div>}

      <Card>
        <CardContent className="divide-y divide-glass-border p-0">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#4285F4]/10"><img src="/brands/google.svg" alt="" className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink" id="google-connect">Google</p>
              <p className="text-xs text-ink-faint">Use your Google identity to sign in to MAX and connect Google services with permissions you approve.</p>
              {google && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Connected {new Date(google.linkedAt).toLocaleDateString()}</span>{googleCalendarConnected && <Badge variant="success">Calendar</Badge>}
                {googleDriveConnected && <Badge variant="success">Drive</Badge>}
                {googleGmailConnected && <Badge variant="success">Gmail</Badge>}
                {googleTasksConnected && <Badge variant="success">Tasks</Badge>}
                {googleContactsConnected && <Badge variant="success">Contacts</Badge>}
                {googleYouTubeConnected && <Badge variant="success">YouTube</Badge>}</div>}
            </div>
            {google ? (
              <div className="flex flex-wrap items-center gap-2">
                <ConnectionStatusBadge account={google} />
                {google.status === "REAUTH_REQUIRED" ? <Button size="sm" onClick={async () => { try { const { authorizationUrl } = await connectedAccountsApi.googleCalendarConnect(); window.location.assign(authorizationUrl); } catch (err) { showToast({ title: "Google reconnection could not start", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" }); } }} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect Google</Button> : googleCalendarConnected && googleDriveConnected && googleGmailConnected && googleTasksConnected && googleContactsConnected && googleYouTubeConnected ? <Badge variant="success"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Google services ready</Badge> : <Button size="sm" variant="secondary" onClick={async () => { try { const { authorizationUrl } = await connectedAccountsApi.googleCalendarConnect(); window.location.assign(authorizationUrl); } catch (err) { showToast({ title: "Couldn't start Google connection", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" }); } }} disabled={busy}><Link2 className="h-3.5 w-3.5" /> Connect Google services</Button>}<Button size="sm" variant="ghost" onClick={() => setUnlinkId(google.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : (
              <GoogleConnectButton onConnected={async () => { await accounts.refetch(); showToast({ title: "Google connected", description: "Your Google identity is now linked to your MAX Account.", variant: "success" }); }} />
            )}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#1ed760]/10"><img src="/brands/spotify.svg" alt="" className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Spotify</p>
              <p className="text-xs text-ink-faint">Music profile and Spotify permissions approved through Spotify OAuth.</p>
              {spotify && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-faint"><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{expiryLabel(spotify.tokenExpiresAt)}</span><span>Linked {new Date(spotify.linkedAt).toLocaleDateString()}</span></div>}
            </div>
            {spotify ? (
              <div className="flex flex-wrap gap-2">
                {spotify.status === "REAUTH_REQUIRED" ? <Button size="sm" onClick={connectSpotify} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect Spotify</Button> : <Button size="sm" variant="secondary" onClick={refreshSpotify} isLoading={busy}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>}
                <ConnectionStatusBadge account={spotify} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(spotify.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectSpotify}><Link2 className="h-3.5 w-3.5" /> Connect Spotify</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#FF0033]/10 text-[#FF4D67]"><Music2 className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">YouTube Music</p>
              <p className="text-xs text-ink-faint">Link your Google account for YouTube-powered music discovery and account-aware recommendations. Playback in MAX uses the official YouTube player.</p>
              {youtubeMusic && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-faint"><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{expiryLabel(youtubeMusic.tokenExpiresAt)}</span><span>Linked {new Date(youtubeMusic.linkedAt).toLocaleDateString()}</span></div>}
            </div>
            {youtubeMusic ? (
              <div className="flex flex-wrap gap-2">
                <ConnectionStatusBadge account={youtubeMusic} />
                <Button size="sm" variant="secondary" onClick={connectYouTubeMusic} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(youtubeMusic.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectYouTubeMusic}><Link2 className="h-3.5 w-3.5" /> Connect YouTube Music</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#5865F2]/10"><img src="/brands/discord.svg" alt="" className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Discord</p>
              <p className="text-xs text-ink-faint">Connect your Discord identity, profile, and server memberships with permissions you approve.</p>
              {discord && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-faint"><span>Linked {new Date(discord.linkedAt).toLocaleDateString()}</span><Badge variant="success">Identity</Badge><Badge variant="success">Servers</Badge></div>}
            </div>
            {discord ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={connectDiscord} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={discord} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(discord.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectDiscord}><Link2 className="h-3.5 w-3.5" /> Connect Discord</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-ink"><FileText className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Notion</p>
              <p className="text-xs text-ink-faint">Connect your Notion workspace to search, read, create and update pages, and query databases you authorize.</p>
              {notion && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(notion.linkedAt).toLocaleDateString()}</span><Badge variant="success">Pages</Badge><Badge variant="success">Databases</Badge><Badge variant="success">Read &amp; write</Badge></div>}
            </div>
            {notion ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={connectNotion} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={notion} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(notion.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectNotion}><Link2 className="h-3.5 w-3.5" /> Connect Notion</Button>}
          </div>
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#4A154B]/10 text-[#611f69]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Slack</p>
              <p className="text-xs text-ink-faint">Link your Slack workspace to MAX. Review and approve the permissions requested by Slack during connection.</p>
              {slack && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(slack.linkedAt).toLocaleDateString()}</span><Badge variant="success">Workspace</Badge><Badge variant="success">Approved permissions</Badge></div>}
            </div>
            {slack ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={connectSlack} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={slack} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(slack.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectSlack}><Link2 className="h-3.5 w-3.5" /> Connect Slack</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#2563EB]/10"><img src="/brands/microsoft.svg" alt="" className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Microsoft</p>
              <p className="text-xs text-ink-faint">Connect Outlook, Calendar, OneDrive, To Do, Contacts, and other approved Microsoft 365 data through Microsoft Graph.</p>
              {microsoft && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(microsoft.linkedAt).toLocaleDateString()}</span><Badge variant="success">Outlook</Badge><Badge variant="success">Calendar</Badge><Badge variant="success">OneDrive</Badge><Badge variant="success">To Do</Badge><Badge variant="success">Contacts</Badge></div>}
            </div>
            {microsoft ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={connectMicrosoft} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={microsoft} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(microsoft.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectMicrosoft}><Link2 className="h-3.5 w-3.5" /> Connect Microsoft</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ink/10"><img src="/brands/github.svg" alt="" className="h-5 w-5 dark:invert" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">GitHub</p>
              <p className="text-xs text-ink-faint">Connect your GitHub identity so MAX can use the GitHub permissions granted to your MAX connection.</p>
              {github && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(github.linkedAt).toLocaleDateString()}</span><Badge variant="success">Identity</Badge><Badge variant="success">Repositories</Badge></div>}
            </div>
            {github ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={connectGithub} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={github} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(github.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectGithub}><Link2 className="h-3.5 w-3.5" /> Connect GitHub</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ink/10"><img src="/brands/x.svg" alt="" className="h-5 w-5 dark:invert" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">X</p>
              <p className="text-xs text-ink-faint">Connect your X identity and approved X data to MAX through OAuth 2.0.</p>
              {x && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(x.linkedAt).toLocaleDateString()}</span><Badge variant="success">Identity</Badge><Badge variant="success">Posts</Badge></div>}
            </div>
            {x ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={connectX} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={x} />
                <Button size="sm" variant="ghost" onClick={() => setUnlinkId(x.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button>
              </div>
            ) : <Button size="sm" onClick={connectX}><Link2 className="h-3.5 w-3.5" /> Connect X</Button>}
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pink-500/10"><img src="/brands/instagram.svg" alt="" className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">Instagram</p><p className="text-xs text-ink-faint">Connect an Instagram professional account through Instagram Login.</p>{instagram && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(instagram.linkedAt).toLocaleDateString()}</span><Badge variant="success">Profile</Badge></div>}</div>
            {instagram ? <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={connectInstagram} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={instagram} /><Button size="sm" variant="ghost" onClick={() => setUnlinkId(instagram.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button></div> : <Button size="sm" onClick={connectInstagram}><Link2 className="h-3.5 w-3.5" /> Connect Instagram</Button>}
          </div>
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-black/10"><img src="/brands/tiktok.svg" alt="" className="h-5 w-5 dark:invert" /></div>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">TikTok</p><p className="text-xs text-ink-faint">Connect TikTok to let MAX use your approved profile and public video permissions.</p>{tiktok && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint"><span>Linked {new Date(tiktok.linkedAt).toLocaleDateString()}</span><Badge variant="success">Profile</Badge><Badge variant="success">Videos</Badge></div>}</div>
            {tiktok ? <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={refreshTikTok} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button><Button size="sm" variant="secondary" onClick={connectTikTok} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button>
                <ConnectionStatusBadge account={tiktok} /><Button size="sm" variant="ghost" onClick={() => setUnlinkId(tiktok.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button></div> : <Button size="sm" onClick={connectTikTok}><Link2 className="h-3.5 w-3.5" /> Connect TikTok</Button>}
          </div>

          <div className="flex items-center gap-4 p-5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-ink-muted"><Link2 className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">Linear</p><p className="text-xs text-ink-faint">Manage engineering issues, projects, cycles and comments.</p></div>
            {linear ? <div className="flex items-center gap-2"><ConnectionStatusBadge account={linear} /><Button size="sm" variant="secondary" onClick={connectLinear} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button><Button size="sm" variant="ghost" onClick={() => setUnlinkId(linear.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button></div> : <Button size="sm" onClick={connectLinear} disabled={busy}><Link2 className="h-3.5 w-3.5" /> Connect Linear</Button>}
          </div>

          <div className="flex items-center gap-4 p-5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-ink-muted"><Link2 className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">Trello</p><p className="text-xs text-ink-faint">Manage boards, lists, cards, comments and due dates from MAX.</p></div>
            {trello ? <div className="flex items-center gap-2"><ConnectionStatusBadge account={trello} /><Button size="sm" variant="secondary" onClick={connectTrello} disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Reconnect</Button><Button size="sm" variant="ghost" onClick={() => setUnlinkId(trello.id)} disabled={busy}><Unlink className="h-3.5 w-3.5" /> Unlink</Button></div> : <Button size="sm" onClick={connectTrello} disabled={busy}><Link2 className="h-3.5 w-3.5" /> Connect Trello</Button>}
          </div>

          {futureProviders.map((p) => (
            <div key={p.id} className="flex items-center gap-4 p-5 opacity-80">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-ink-muted"><Link2 className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{p.name}</p><p className="text-xs text-ink-faint">{p.description}</p></div>
              <Badge variant="neutral">Coming soon</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex gap-3 rounded-2xl border border-success/15 bg-success/5 p-4">
        <Shield className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        <p className="text-xs leading-5 text-ink-muted">Google, Microsoft, Spotify, Discord, Slack, GitHub, X, Instagram, and TikTok credentials are handled by MAX Auth. Connected Apps never receives third-party access or refresh tokens. Google Workspace access is limited to the scopes approved by the user.</p>
      </div>

      <Modal open={Boolean(unlinkId)} onClose={() => !busy && setUnlinkId(null)} title="Unlink account?" description="This removes the selected third-party connection from your MAX Account. You can connect it again later.">
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setUnlinkId(null)} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={unlink} isLoading={busy}>Unlink account</Button>
        </div>
      </Modal>
    </div>
  );
}
