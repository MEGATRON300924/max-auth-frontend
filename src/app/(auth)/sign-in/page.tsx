"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, UserRound, ShieldCheck, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { useAuth } from "@/lib/auth/useAuth";
import { useToast } from "@/lib/hooks/useToast";
import { ApiError } from "@/lib/api/ApiError";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { ProfileRing } from "@/components/subscription/PlanIdentity";

const LAST_ACCOUNT_KEY = "max-auth:last-account";
const ACCOUNTS_KEY = "max-auth:accounts";
const ACCOUNT_AVATARS_KEY = "max-auth:account-avatars";
const MAX_REMEMBERED_ACCOUNTS = 5;
const RETURN_TO_KEY = "max-auth:oauth-return-to";
type SignInStep = "choose" | "credentials";

function getSafeReturnTo(value: string | null | undefined) {
  if (typeof window === "undefined" || !value) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname.startsWith("//")) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function getDestination() {
  if (typeof window === "undefined") return "/dashboard";
  const queryReturnTo = new URLSearchParams(window.location.search).get("returnTo");
  const fromQuery = getSafeReturnTo(queryReturnTo);
  if (fromQuery && fromQuery !== "/dashboard") return fromQuery;
  try {
    const saved = getSafeReturnTo(window.sessionStorage.getItem(RETURN_TO_KEY));
    if (saved) return saved;
  } catch {}
  return fromQuery || "/dashboard";
}

function getClientName() {
  if (typeof window === "undefined") return null;
  const returnTo = new URLSearchParams(window.location.search).get("returnTo");
  if (!returnTo) return null;
  try {
    const url = new URL(returnTo, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname !== "/authorize") return null;
    return url.searchParams.get("client_name") || null;
  } catch {
    return null;
  }
}

export default function SignInPage() {
  const { login, passkeyLogin, logout, user, isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [step, setStep] = useState<SignInStep>("choose");
  const [identifier, setIdentifier] = useState("");
  const [rememberedAccounts, setRememberedAccounts] = useState<string[]>([]);
  const [rememberedAvatars, setRememberedAvatars] = useState<Record<string, string>>({});
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [error, setError] = useState<string | null>(null);


  const handlePasskeySignIn = async () => {
    if (!identifier.trim()) {
      setError("Enter your email or username first so MAX can find your passkeys.");
      return;
    }
    setError(null);
    setIsPasskeyLoading(true);
    try {
      await passkeyLogin(identifier.trim(), mfaRequired ? mfaCode.trim() : undefined);
      const destination = getDestination();
      try { window.sessionStorage.removeItem(RETURN_TO_KEY); } catch {}
      showToast({ title: "Signed in with passkey", variant: "success" });
      window.location.assign(destination);
    } catch (err) {
      if (err instanceof ApiError && err.code === "MFA_REQUIRED") {
        setMfaRequired(true);
        setMfaCode("");
        setError("Your account also requires its authenticator code. Enter it, then choose Continue with passkey again.");
      } else {
        setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Passkey sign-in failed.");
      }
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  useEffect(() => {
    const clientName = getClientName();
    document.title = clientName ? `Sign in with ${clientName}` : "Sign In With Your MAX Account";
  }, []);

  useEffect(() => {  useEffect(() => {
    try {
      // Preserve the OAuth authorization page across password login, Google login,
      // refreshes, and route transitions. Do not overwrite a valid return path with null.
      const queryReturnTo = new URLSearchParams(window.location.search).get("returnTo");
      const current = getSafeReturnTo(queryReturnTo);
      if (current && current !== "/dashboard") {
        window.sessionStorage.setItem(RETURN_TO_KEY, current);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const savedAvatars = window.localStorage.getItem(ACCOUNT_AVATARS_KEY);
      if (savedAvatars) {
        const parsedAvatars: unknown = JSON.parse(savedAvatars);
        if (parsedAvatars && typeof parsedAvatars === "object" && !Array.isArray(parsedAvatars)) {
          setRememberedAvatars(Object.fromEntries(Object.entries(parsedAvatars).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0)));
        }
      }
      const savedList = window.localStorage.getItem(ACCOUNTS_KEY);
      const legacy = window.localStorage.getItem(LAST_ACCOUNT_KEY);
      let accounts: string[] = [];
      if (savedList) {
        const parsed: unknown = JSON.parse(savedList);
        if (Array.isArray(parsed)) accounts = parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
      }
      if (legacy && !accounts.some((item) => item.toLowerCase() === legacy.toLowerCase())) accounts.unshift(legacy);
      accounts = [...new Map(accounts.map((item) => [item.toLowerCase(), item])).values()].slice(0, MAX_REMEMBERED_ACCOUNTS);
      setRememberedAccounts(accounts);
      if (accounts.length) setRememberMe(true);
      if (accounts.length) window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
      window.localStorage.removeItem(LAST_ACCOUNT_KEY);
    } catch {}
  }, []);

  const persistRememberedAccounts = (accounts: string[]) => {
    const unique = [...new Map(accounts.map((item) => [item.toLowerCase(), item])).values()].slice(0, MAX_REMEMBERED_ACCOUNTS);
    setRememberedAccounts(unique);
    try {
      if (unique.length) window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(unique));
      else window.localStorage.removeItem(ACCOUNTS_KEY);
      window.localStorage.removeItem(LAST_ACCOUNT_KEY);
    } catch {}
  };

  const forgetAccount = (account: string) => {
    persistRememberedAccounts(rememberedAccounts.filter((item) => item.toLowerCase() !== account.toLowerCase()));
  };

  const beginWithAccount = (account: string) => {
    setIdentifier(account); setRememberMe(true); setPassword(""); setMfaCode(""); setMfaRequired(false); setUseRecoveryCode(false); setError(null); setStep("credentials");
  };
  const useAnotherAccount = async () => {
    setIsSwitchingAccount(true);
    setError(null);
    try {
      await logout();
      setIdentifier("");
      setRememberMe(false);
      setPassword("");
      setMfaCode("");
      setMfaRequired(false);
      setUseRecoveryCode(false);
      setStep("credentials");
    } catch {
      setError("We couldn't switch accounts right now. Please try again.");
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  const continueWithCurrentAccount = () => {
    const destination = getDestination();
    try { window.sessionStorage.removeItem(RETURN_TO_KEY); } catch {}
    window.location.assign(destination);
  };

  const cancelReturningSignIn = () => {
    try { window.sessionStorage.removeItem(RETURN_TO_KEY); } catch {}
    window.location.assign("/dashboard");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (mfaRequired && (useRecoveryCode ? mfaCode.trim().length < 8 : !/^\d{6}$/.test(mfaCode))) {
      setError(useRecoveryCode ? "Enter one of your recovery codes." : "Enter the 6-digit code from your authenticator app.");
      return;
    }
    setIsLoading(true);
    try {
      const account = identifier.trim();
      await login(account, password, rememberMe, mfaRequired ? mfaCode.trim() : undefined);
      // Cache only the public avatar URL for this remembered account so the account picker
      // can show the same profile image on the next visit without exposing account data.
      try {
        const { user: signedInUser } = await (await import("@/lib/api/profile")).profileApi.get();
        if (signedInUser.avatarUrl) {
          const nextAvatars = { ...rememberedAvatars, [account.toLowerCase()]: signedInUser.avatarUrl };
          setRememberedAvatars(nextAvatars);
          window.localStorage.setItem(ACCOUNT_AVATARS_KEY, JSON.stringify(nextAvatars));
        }
      } catch {}
      const destination = getDestination();
      try {
        if (rememberMe) {
          persistRememberedAccounts([account, ...rememberedAccounts.filter((item) => item.toLowerCase() !== account.toLowerCase())]);
        } else if (rememberedAccounts.some((item) => item.toLowerCase() === account.toLowerCase())) {
          persistRememberedAccounts(rememberedAccounts.filter((item) => item.toLowerCase() !== account.toLowerCase()));
        }
        window.sessionStorage.removeItem(RETURN_TO_KEY);
      } catch {}
      showToast({ title: "Welcome back", variant: "success" });
      window.location.assign(destination);
    } catch (err) {
      if (err instanceof ApiError && err.code === "MFA_REQUIRED") {
        setMfaRequired(true);
        setMfaCode("");
        setError(null);
      } else {
        setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      }
    } finally { setIsLoading(false); }
  };

  const clientName = getClientName();
  const signupReturnTo = getDestination();
  const createAccountHref = signupReturnTo !== "/dashboard"
    ? `/create-account?returnTo=${encodeURIComponent(signupReturnTo)}`
    : "/create-account";
  const signInTitle = clientName ? "You’re about to sign in to:" : "Sign In With Your MAX Account";
  const signInDescription = clientName ? "Continue securely with your MAX Account." : "Use your MAX Account to continue to MAX services and apps.";

  if (isAuthLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#050505] px-6 text-white" aria-busy="true">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-white" />
      </main>
    );
  }

  if (isAuthenticated && user) {
    const displayName = user.displayName || user.fullName || user.username || "MAX Account";
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-[#050505] px-5 py-10 text-white">
        <section className="flex w-full max-w-[420px] flex-col items-center text-center">
          <ProfileRing tier={user.subscriptionTier} size={136} className="mb-8">
            <img
              src={user.avatarUrl || "/user.png"}
              alt={`${displayName}'s profile picture`}
              referrerPolicy="no-referrer"
              onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/user.png"; }}
              className="h-full w-full rounded-full object-cover"
            />
          </ProfileRing>
          <p className="text-sm font-medium tracking-wide text-white/60">Welcome back</p>
          <h1 className="mt-2 break-words text-3xl font-semibold tracking-tight text-white sm:text-4xl">{displayName}</h1>
          <p className="mt-2 max-w-full break-all text-sm text-white/55">{user.email}</p>
          {getClientName() && (
            <p className="mt-5 text-sm text-white/70">Continue to <span className="font-semibold text-white">{getClientName()}</span></p>
          )}
          <div className="mt-9 flex w-full flex-col gap-3">
            <button type="button" onClick={continueWithCurrentAccount} className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#2563eb] px-6 text-base font-semibold text-white transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]">
              Continue
            </button>
            <button type="button" onClick={cancelReturningSignIn} className="flex h-12 w-full items-center justify-center rounded-full border border-white/20 bg-transparent px-6 text-sm font-semibold text-white/85 transition hover:border-white/40 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
              Cancel
            </button>
          </div>
          <button type="button" onClick={useAnotherAccount} disabled={isSwitchingAccount} className="mt-7 rounded-full px-3 py-2 text-sm text-white/55 underline decoration-white/25 underline-offset-4 transition hover:text-white disabled:cursor-wait disabled:opacity-50">
            {isSwitchingAccount ? "Switching account…" : "Not you? Sign in with another account"}
          </button>
          {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen w-full max-w-none overflow-x-hidden bg-base px-3 py-5 text-ink sm:px-4 sm:py-10 lg:grid lg:grid-cols-[minmax(0,1fr)_44%] lg:p-0">
      <div className="flex min-h-[calc(100vh-2.5rem)] w-full min-w-0 items-center justify-center sm:min-h-[calc(100vh-5rem)] lg:min-h-screen lg:items-start lg:justify-start lg:py-[clamp(56px,9vh,120px)] lg:pl-[clamp(24px,9.6vw,155px)] lg:pr-10">
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] w-full max-w-[450px] min-w-0 flex-col items-center justify-center sm:min-h-[calc(100vh-5rem)] lg:mx-0 lg:min-h-0 lg:max-w-[560px] lg:items-stretch lg:justify-start">
        <section className="w-full border border-glass-border bg-base-raised px-4 py-6 shadow-sm sm:px-10 sm:py-10 lg:rounded-none lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:shadow-none">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center overflow-hidden rounded-[26px] border border-glass-border bg-base-raised shadow-none sm:h-24 sm:w-24"><img src="/max_auth.jpg" alt="MAX AI logo" className="h-16 w-16 object-contain sm:h-20 sm:w-20" /></div>
            <h1 className="mt-4 text-[30px] font-bold tracking-[-0.04em] text-ink sm:text-[36px] lg:mt-0">{step === "choose" ? signInTitle : mfaRequired ? "Verify it’s you" : "Enter your password"}</h1>
            {step === "choose" && clientName && <p className="mt-2 break-words text-lg font-semibold text-ink">{clientName}</p>}
            <p className="mt-2 text-[14px] leading-6 text-ink-muted sm:text-base">
              {step === "choose" ? signInDescription : mfaRequired ? (useRecoveryCode ? "Enter a recovery code to finish signing in." : "Enter the 6-digit code from your authenticator app.") : "Verify your MAX Account to continue securely."}
            </p>
          </div>

          {step === "choose" ? (
            <div className="mt-8">
              <div className="space-y-2">
                {rememberedAccounts.map((account, index) => (
                  <div key={account.toLowerCase()} className="group flex w-full items-center gap-2 rounded-[16px] border border-glass-border bg-base-raised px-2.5 py-2.5 transition-colors hover:border-ink-faint hover:bg-glass-hover sm:gap-3 sm:px-3 sm:py-3">
                    <button type="button" onClick={() => beginWithAccount(account)} className="flex min-w-0 flex-1 items-center gap-2 text-left sm:gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-glass-border bg-glass sm:h-10 sm:w-10"><img src={rememberedAvatars[account.toLowerCase()] || "/user.png"} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.src = "/user.png"; }} className="h-full w-full rounded-full object-cover" /></div>
                      <div className="min-w-0 flex-1"><p className="break-all text-[13px] font-medium leading-5 sm:text-sm">{account}</p><p className="mt-0.5 text-sm text-ink-muted">{index === 0 ? "Last used" : "Remembered on this device"}</p></div>
                      <span className="shrink-0 text-xs font-medium text-ink sm:text-sm">Continue</span>
                    </button>
                    <button type="button" onClick={() => forgetAccount(account)} aria-label={`Forget ${account}`} title="Forget this account" className="shrink-0 rounded-full px-1.5 py-1 text-[11px] text-ink-muted hover:bg-glass-hover sm:px-2 sm:text-xs">Remove</button>
                  </div>
                ))}
                <button type="button" onClick={useAnotherAccount} className="flex w-full items-center gap-3 border border-dashed border-glass-border px-3 py-3 text-left transition-colors hover:bg-glass-hover"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-glass"><UserRound className="h-5 w-5 text-ink-muted" /></div><div className="min-w-0 flex-1"><p className="text-sm font-medium">Use another MAX Account</p><p className="mt-0.5 text-sm text-ink-muted ">Sign in with a different email or username</p></div><span className="text-lg text-ink-muted">›</span></button>
              </div>
              <div className="my-5 flex items-center gap-3 text-ink-faint sm:my-7"><div className="h-px flex-1 bg-glass-border" /><span className="text-xs text-ink-faint">OR</span><div className="h-px flex-1 bg-glass-border" /></div>
              <GoogleSignInButton />
              <p className="mt-7 text-center text-sm text-ink-muted">Don&apos;t have a MAX Account? <Link href={createAccountHref} className="font-semibold text-ink underline underline-offset-4 hover:underline">Create one</Link></p>
            </div>
          ) : (
            <div className="mt-8">
              <button type="button" onClick={() => { setError(null); setPassword(""); setMfaCode(""); setMfaRequired(false); setUseRecoveryCode(false); setStep("choose"); }} className="mb-7 inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Back</button>
              <label className="mb-5 block"><span className="mb-2 block text-sm font-medium">Email or username</span><span className="relative block"><UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" /><input type="text" value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" className="h-12 w-full rounded-md border border-glass-border bg-base px-11 text-sm outline-none transition-colors focus:border-ink-faint focus:ring-0 " placeholder="Email or username" required autoFocus /></span></label>
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {error && <Alert variant="danger">{error}</Alert>}
                {!mfaRequired ? (
                  <>
                    <label className="block"><span className="mb-2 block text-sm font-medium">Password</span><span className="relative block"><Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" /><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-md border border-glass-border bg-base px-11 text-sm outline-none transition-colors focus:border-ink-faint focus:ring-0" placeholder="Password" required autoFocus /></span></label>
                    <div className="flex items-center justify-between gap-4"><label className="flex items-center gap-2 text-sm text-ink-muted"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-glass-border text-ink focus:ring-0" />Remember this account</label><Link href="/forgot-password" className="text-sm font-medium text-ink underline underline-offset-4">Forgot password?</Link></div>
                  </>
                ) : (
                  <label className="block"><span className="mb-2 flex items-center gap-2 text-sm font-medium"><ShieldCheck className="h-4 w-4 text-ink-muted" />{useRecoveryCode ? "Recovery code" : "Authenticator code"}</span><input value={mfaCode} onChange={(event) => setMfaCode(useRecoveryCode ? event.target.value : event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode={useRecoveryCode ? "text" : "numeric"} autoComplete="one-time-code" maxLength={useRecoveryCode ? 32 : 6} className="h-12 w-full rounded-md border border-glass-border bg-base px-4 text-center font-mono text-base tracking-[.22em] outline-none focus:border-ink-faint focus:ring-0" placeholder={useRecoveryCode ? "XXXX-XXXX-XXXX" : "123456"} required autoFocus /></label>
                )}
                <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>{mfaRequired ? "Verify and sign in" : "Sign in"}</Button>
                {mfaRequired && <div className="text-center"><button type="button" onClick={() => { setUseRecoveryCode((value) => !value); setMfaCode(""); setError(null); }} className="text-sm font-medium text-ink underline underline-offset-4 hover:underline ">{useRecoveryCode ? "Use authenticator app instead" : "Use a recovery code instead"}</button></div>}
              </form>
              <div className="my-5 flex items-center gap-3 text-ink-faint"><div className="h-px flex-1 bg-glass-border" /><span className="text-xs">OR</span><div className="h-px flex-1 bg-glass-border" /></div>
              <button type="button" onClick={handlePasskeySignIn} disabled={isPasskeyLoading || isLoading} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-glass-border bg-base-raised px-4 text-sm font-semibold text-ink transition hover:bg-glass-hover disabled:cursor-wait disabled:opacity-60">
                <Fingerprint className="h-4 w-4" />{isPasskeyLoading ? "Waiting for your passkey…" : mfaRequired ? "Continue with passkey" : "Sign in with a passkey"}
              </button>
              {mfaRequired && <p className="mt-5 text-center text-xs leading-5 text-ink-muted ">Your recovery codes are single-use. If you use one here, it will be consumed.</p>}
            </div>
          )}
        </section>
        <footer className="mt-5 flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 pb-2 text-xs text-ink-faint lg:justify-start">
          <Link href="/terms-of-service" className="hover:underline">Terms and Conditions</Link>
          <span aria-hidden="true">·</span>
          <Link href="/privacy-policy" className="hover:underline">Privacy Policy</Link>
        </footer>
      </div>
      </div>
      <aside aria-label="The MAX AI Ecosystem" className="relative hidden min-h-screen w-full min-w-0 overflow-hidden lg:my-[19px] lg:mr-4 lg:flex lg:flex-col lg:items-center lg:justify-center lg:rounded-[34px] lg:border lg:border-[rgba(34,211,238,.35)] lg:bg-[radial-gradient(ellipse_at_52%_38%,#1554d5_0%,#0b2b79_34%,#06153f_72%,#030817_100%)] lg:shadow-[inset_0_0_40px_rgba(20,184,166,.12)]">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[42%] h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/30 blur-[110px]" />
        <div className="absolute inset-0 flex items-center justify-center pb-24">
          <video className="relative z-10 h-[min(68vh,680px)] w-[min(68vh,680px)] max-h-[78%] max-w-[92%] object-contain drop-shadow-[0_0_42px_rgba(45,126,255,0.55)]" src="https://www.max-ai.name.ng/max-orb.webm" autoPlay muted loop playsInline preload="auto" aria-label="MAX animated orb" />
        </div>
        <h2 className="absolute bottom-[7%] z-10 w-full max-w-full px-4 text-center text-3xl font-black leading-[1.05] tracking-[-0.045em] text-white xl:px-6 xl:text-4xl 2xl:text-5xl">
          <span className="text-sky-300">The </span><span><span className="text-pink-400">M</span><span className="text-rose-400">a</span><span className="text-red-500">x</span></span><span className="text-white"> AI Ecosystem</span>
        </h2>
      </aside>
    </main>
  );
}
