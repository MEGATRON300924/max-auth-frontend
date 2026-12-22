"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ArrowRightLeft, Check, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { authApi, type OAuthAuthorizationRequest } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/ApiError";
import { ProfileRing } from "@/components/subscription/PlanIdentity";

const SCOPE_LABELS: Record<string, { title: string; description: string }> = {
  openid: { title: "Confirm your MAX identity", description: "Let this app know that your MAX account signed in." },
  profile: { title: "Basic profile", description: "Share your MAX display name and username." },
  "profile:read": { title: "Read your profile", description: "Allow this app to read the profile details stored in your MAX Account." },
  "profile:write": { title: "Update your MAX profile", description: "Allow this app to change the supported profile details stored in your MAX Account." },
  email: { title: "Email address", description: "Share the email address associated with your MAX account." },
  "email:read": { title: "Read your email", description: "Allow this app to read your MAX account email address." },
  "account:read": { title: "Account information", description: "Read basic information about your MAX account." },
  "identity:read": { title: "MAX identity", description: "Read your MAX account identifier." },
  "memory:read": { title: "Read MAX Memory", description: "Allow this app to read the MAX Memory information made available to it." },
  "memory:write": { title: "Update MAX Memory", description: "Allow this app to add, update or remove supported information in your MAX Memory." },
  "connected-apps:read": { title: "Use your connected services", description: "Allow this app to use supported third-party services linked to your MAX Account. The data and actions available depend on each provider connection and the permissions you granted that provider." },
  "home:devices:read": { title: "Read your MAX Home devices", description: "Share your device list and current device states with Google so it can show your devices in Google Home." },
  "home:devices:control": { title: "Control your MAX Home devices", description: "Allow Google to send supported device commands to your MAX Home. Commands are subject to your household permissions." },
  "developer:manage": { title: "Manage your developer applications", description: "Create and manage OAuth applications owned by your MAX Account in MAX for Developers." },
  "business:read": { title: "Read a business identity", description: "Share the selected business's basic identity and profile with this app." },
  "business:manage": { title: "Manage a business identity", description: "Allow business profile actions that your business role permits." },
  "business:members:read": { title: "Read the business team", description: "Share business team membership and role information with this app." },
  "business:members:manage": { title: "Manage business team access", description: "Allow team invitations and membership changes where your role permits." },
  "business:apps:manage": { title: "Manage connected business apps", description: "Allow management of MAX product connections for the selected business." },
  offline_access: { title: "Stay connected", description: "Allow this app to refresh its access when you're not actively using it." },
};

function AuthorizeContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const requestToken = params.get("request_token") || "";
  const [trustedRequest, setTrustedRequest] = useState<OAuthAuthorizationRequest | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [isApproving, setIsApproving] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storedAvatarUrl, setStoredAvatarUrl] = useState<string | null>(null);

  // Reuse the uploaded account-picture cache maintained by the profile page.
  useEffect(() => {
    if (!user || user.avatarUrl) return;
    try {
      const stored = JSON.parse(window.localStorage.getItem("max-auth:account-avatars") || "{}") as Record<string, string>;
      const cachedAvatar = stored[user.email.toLowerCase()] || stored[user.username.toLowerCase()];
      if (cachedAvatar) setStoredAvatarUrl(cachedAvatar);
    } catch {
      // A missing or malformed cache must never block authorization.
    }
  }, [user]);

  const accountAvatarUrl = user?.avatarUrl || storedAvatarUrl;

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      const returnTo = window.location.pathname + window.location.search;
      router.replace(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    let cancelled = false;
    setTrustedRequest(null);
    setValidationError(null);
    setIsValidating(true);
    if (!requestToken) {
      setValidationError("This authorization link is incomplete. Return to the app that sent you here and try again.");
      setIsValidating(false);
      return () => { cancelled = true; };
    }
    authApi.getOAuthRequest(requestToken)
      .then((request) => { if (!cancelled) setTrustedRequest(request); })
      .catch((err) => {
        if (cancelled) return;
        setValidationError(err instanceof ApiError && err.code === "INVALID_SCOPE"
          ? "Some requested permissions are invalid or aren't enabled for this application. No access has been granted."
          : "This authorization request could not be verified or has expired. No access has been granted.");
      })
      .finally(() => { if (!cancelled) setIsValidating(false); });
    return () => { cancelled = true; };
  }, [isAuthenticated, isLoading, requestToken]);

  const switchAccount = async () => {
    if (isSwitchingAccount) return;
    setError(null);
    setIsSwitchingAccount(true);
    try {
      // Preserve the complete OAuth request so sign-in resumes this exact consent flow.
      const returnTo = window.location.pathname + window.location.search;
      await logout();
      router.replace(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`);
    } catch {
      setError("We couldn\'t switch accounts right now. Please try again.");
      setIsSwitchingAccount(false);
    }
  };

  const cancelAuthorization = () => {
    if (!trustedRequest || isCancelling) return;
    setIsCancelling(true);
    // This redirect URI comes from the server-validated OAuth request, never raw query input.
    try {
      const destination = new URL(trustedRequest.redirectUri);
      destination.searchParams.set("error", "access_denied");
      destination.searchParams.set("error_description", "The user cancelled authorization.");
      if (trustedRequest.state) destination.searchParams.set("state", trustedRequest.state);
      window.location.assign(destination.toString());
    } catch {
      setError("We couldn\'t return you to the requesting app. Please try again.");
      setIsCancelling(false);
    }
  };

  const approve = async () => {
    if (!trustedRequest || isApproving) return;
    setError(null);
    setIsApproving(true);
    try {
      const result = await authApi.approveOAuth({
        clientId: trustedRequest.clientId,
        redirectUri: trustedRequest.redirectUri,
        scopes: trustedRequest.scopes.join(" "),
        ...(trustedRequest.codeChallenge ? { codeChallenge: trustedRequest.codeChallenge, codeChallengeMethod: trustedRequest.codeChallengeMethod } : {}),
        state: trustedRequest.state,
        requestToken,
      });
      window.location.assign(result.redirectUri);
    } catch (err) {
      setError(err instanceof ApiError && err.code === "INVALID_SCOPE"
        ? "The application's permissions changed before approval. No access was granted. Return to the app and try again."
        : "We couldn't complete this request. No access was granted. Please try again.");
      setIsApproving(false);
    }
  };

  if (isLoading || !isAuthenticated || isValidating) {
    return <main className="grid min-h-screen place-items-center bg-[#f7f8fa] px-4 text-[#252b36] dark:bg-[#17191d] dark:text-[#e5e7eb]"><p className="text-sm text-[#667085] dark:text-[#a2a8b3]">Checking this request…</p></main>;
  }

  if (!trustedRequest || validationError) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f8fa] px-4 py-10 text-[#252b36] dark:bg-[#17191d] dark:text-[#e5e7eb]">
        <section className="w-full max-w-lg rounded-3xl border border-[#e3e7ed] bg-white p-7 shadow-sm dark:border-[#373b44] dark:bg-[#202329] sm:p-9">
          <div className="mb-6 flex items-center gap-3"><img src="/max_auth.jpg" alt="MAX" className="h-9 w-9 rounded-xl object-contain" /><span className="text-sm font-semibold text-[#667085] dark:text-[#a2a8b3]">MAX</span></div>
          <h1 className="text-2xl font-semibold tracking-tight">We couldn't verify this request</h1>
          <p className="mt-3 text-sm leading-6 text-[#667085] dark:text-[#a2a8b3]">{validationError || "This authorization request is invalid or has expired. No access has been granted."}</p>
          <p className="mt-4 text-sm leading-6 text-[#667085] dark:text-[#a2a8b3]">If you're the developer, review the requested scopes and registered redirect URI in MAX for Developers or MAX Auth. Ask only for the permissions the app needs.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="https://developers.max-ai.name.ng" className="inline-flex h-11 items-center justify-center rounded-full bg-[#3569b7] px-5 text-sm font-semibold text-white transition hover:brightness-105">MAX for Developers</a>
            <button type="button" onClick={() => router.push("/")} className="inline-flex h-11 items-center justify-center rounded-full border border-[#d7dce4] px-5 text-sm font-semibold transition hover:bg-[#f7f8fa] dark:border-[#454a54] dark:hover:bg-[#2b2f36]">Back to MAX</button>
          </div>
          <div className="mt-7 flex justify-center gap-5 text-xs text-[#667085] dark:text-[#a2a8b3]"><a href="/privacy-policy" className="hover:underline">Privacy</a><a href="/terms-of-service" className="hover:underline">Terms</a></div>
        </section>
      </main>
    );
  }

  const displayedScopes = [...new Set(trustedRequest.scopes)].map((scope) => ({
    scope,
    ...(SCOPE_LABELS[scope] || { title: "Additional permission", description: "This app has requested an additional permission for your MAX Account." }),
  }));
  let requestingHost = "Unknown site";
  try { requestingHost = new URL(trustedRequest.redirectUri).host; } catch { /* The backend has already validated this redirect URI. */ }

  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-8 text-[#252b36] dark:bg-[#17191d] dark:text-[#e5e7eb] sm:py-12">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-[520px] items-center justify-center">
        <section className="w-full rounded-[24px] border border-[#e3e7ed] bg-white p-6 shadow-sm dark:border-[#373b44] dark:bg-[#202329] sm:p-9">
          <div className="mb-7 flex items-center gap-3">
            <img src="/max_auth.jpg" alt="MAX" className="h-9 w-9 rounded-xl object-contain" />
            <span className="text-sm font-semibold text-[#667085] dark:text-[#a2a8b3]">MAX</span>
          </div>

          <div className="flex items-start gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#edf3fc] text-[#3569b7] dark:bg-[#293342] dark:text-[#9abcf6]"><ShieldCheck className="h-6 w-6" /></div>
            <div className="min-w-0">
              <h1 className="text-[25px] font-semibold leading-tight tracking-tight">This site is requesting access</h1>
              <p className="mt-2 text-sm leading-6 text-[#667085] dark:text-[#a2a8b3]"><span className="font-semibold text-[#252b36] dark:text-[#e5e7eb]">{trustedRequest.clientName}</span> wants to connect to your MAX Account.</p>
              {trustedRequest.clientName.toLowerCase().includes("max home") && <p className="mt-2 text-sm leading-6 text-[#667085] dark:text-[#a2a8b3]">By continuing, you authorize Google to access your MAX Home devices and control supported devices on your behalf, subject to your household permissions.</p>}
              <p className="mt-1 text-xs text-[#667085] dark:text-[#a2a8b3]">Redirects to {requestingHost}</p>
              {trustedRequest.businessId && <div className="mt-3 rounded-xl border border-[#d9e3f1] bg-[#f4f7fc] px-3 py-2.5 dark:border-[#3c4656] dark:bg-[#252c37]"><p className="text-xs font-semibold text-[#252b36] dark:text-[#e5e7eb]">Business context</p><p className="mt-1 text-sm font-medium text-[#252b36] dark:text-[#e5e7eb]">{trustedRequest.businessName || "Selected MAX business"}</p><p className="mt-1 break-all font-mono text-[11px] text-[#667085] dark:text-[#a2a8b3]">{trustedRequest.businessId}</p></div>}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-[#e3e7ed] p-3 dark:border-[#373b44]">
            <ProfileRing tier={user?.subscriptionTier ?? "FREE"} size={44} className="shrink-0">
              <div className="h-full w-full overflow-hidden rounded-full bg-[#edf3fc] dark:bg-[#293342]">
                {accountAvatarUrl ? (
                  <img
                    src={accountAvatarUrl}
                    alt="MAX account profile picture"
                    className="h-full w-full rounded-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = "/user.png";
                    }}
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[#3569b7] dark:text-[#9abcf6]"><UserRound className="h-5 w-5" /></div>
                )}
              </div>
            </ProfileRing>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{user?.displayName || user?.username || "Your MAX Account"}</p><p className="truncate text-xs text-[#667085] dark:text-[#a2a8b3]">{user?.email || "Signed-in account"}</p></div>
            <Check className="h-4 w-4 text-[#39845a]" />
          </div>
          <div className="mt-2 flex justify-end">
            <button type="button" onClick={switchAccount} disabled={isSwitchingAccount || isCancelling || isApproving} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#d7dce4] px-3.5 text-xs font-semibold text-[#435c7d] transition hover:bg-[#f7f8fa] disabled:cursor-wait disabled:opacity-60 dark:border-[#454a54] dark:text-[#b3c5df] dark:hover:bg-[#2b2f36]">
              <ArrowRightLeft className="h-3.5 w-3.5" />
              {isSwitchingAccount ? "Switching account…" : "Switch account"}
            </button>
          </div>

          <div className="mt-7">
            <h2 className="text-sm font-semibold">The app is asking to:</h2>
            <div className="mt-3 divide-y divide-[#e9ecf1] rounded-2xl border border-[#e3e7ed] dark:divide-[#373b44] dark:border-[#373b44]">
              {displayedScopes.map(({ scope, title, description }) => (
                <div key={scope} className="flex items-start gap-3 p-4">
                  <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#f0f2f5] text-[#435c7d] dark:bg-[#2b2f36] dark:text-[#b3c5df]"><Check className="h-4 w-4" /></div>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{title}</p><p className="mt-1 text-sm leading-5 text-[#667085] dark:text-[#a2a8b3]">{description}</p></div>
                </div>
              ))}
            </div>
          </div>

          {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>}

          {trustedRequest.scopes.includes("connected-apps:read") && (
            <div role="note" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
              <p className="font-semibold">Connected-service access</p>
              <p className="mt-1">This app may interact with services you have linked to MAX. Depending on the provider permissions you granted and the features you use, this can include reading provider data or performing actions such as sending messages, changing files or deleting content. The list above describes the MAX permission requested; each provider's own authorization and permissions also apply.</p>
            </div>
          )}
          <p className="mt-5 text-xs leading-5 text-[#667085] dark:text-[#a2a8b3]">Only continue if you recognize this site and trust it with the permissions listed above. You can revoke app access later in your MAX Account settings.</p>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={cancelAuthorization} disabled={isCancelling || isApproving || isSwitchingAccount} className="inline-flex h-12 items-center justify-center rounded-full border border-[#d7dce4] px-5 text-sm font-semibold transition hover:bg-[#f7f8fa] disabled:cursor-wait disabled:opacity-60 dark:border-[#454a54] dark:hover:bg-[#2b2f36]">{isCancelling ? "Cancelling…" : "Cancel"}</button>
            <button type="button" onClick={approve} disabled={isApproving || isCancelling || isSwitchingAccount} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#3569b7] px-6 text-sm font-semibold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60">{isApproving ? "Connecting…" : "Continue"} {!isApproving && <ArrowRight className="h-4 w-4" />}</button>
          </div>
          <div className="mt-7 flex justify-center gap-5 text-xs text-[#667085] dark:text-[#a2a8b3]"><a href="/privacy-policy" className="hover:underline">Privacy</a><a href="/terms-of-service" className="hover:underline">Terms</a></div>
        </section>
      </div>
    </main>
  );
}

export default function AuthorizePage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center"><p className="text-sm text-ink-muted">Checking this request…</p></main>}><AuthorizeContent /></Suspense>;
}
