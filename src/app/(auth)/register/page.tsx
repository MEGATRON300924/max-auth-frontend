"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ShieldCheck, UserRound, Layers3 } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/Button";

function RegistrationWelcomeContent() {
  const params = useSearchParams();
  const returnTo = params.get("returnTo");
  let safeReturnTo = "";
  let clientName: string | null = null;

  if (returnTo) {
    try {
      const target = new URL(returnTo, "https://auth.max-ai.name.ng");
      if (target.origin === "https://auth.max-ai.name.ng" && target.pathname === "/authorize" && target.searchParams.has("request_token")) {
        safeReturnTo = `${target.pathname}${target.search}`;
        clientName = target.searchParams.get("client_name");
      }
    } catch {
      safeReturnTo = "";
    }
  }

  const createAccountHref = safeReturnTo ? `/create-account?returnTo=${encodeURIComponent(safeReturnTo)}` : "/create-account";

  return (
    <AuthCard
      title="Welcome to The MAX AI Ecosystem"
      subtitle="You're about to create your MAX Account. One account gives you access to MAX products and services, with a consistent identity across the ecosystem."
      footer={<><span>Already have a MAX Account? </span><Link href={safeReturnTo ? `/sign-in?returnTo=${encodeURIComponent(safeReturnTo)}` : "/sign-in"} className="font-medium text-brand-400 hover:text-brand-300">Sign in</Link></>}
    >
      <div className="mb-6 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-glass-border bg-base-raised p-3">
          <img src="/cloud-shield-icon.svg" alt="MAX Auth" className="h-full w-full object-contain" />
        </div>
      </div>
      {clientName && <p className="mb-5 text-center text-sm text-ink-muted">You are signing up to continue to <span className="font-semibold text-ink">{clientName}</span>.</p>}
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-2xl border border-glass-border bg-base-raised p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-ink-muted"><UserRound className="h-4 w-4" /></div>
          <div><p className="text-sm font-medium text-ink">One MAX Account</p><p className="mt-1 text-sm leading-5 text-ink-muted">Use one secure identity across supported MAX products and services.</p></div>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-glass-border bg-base-raised p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-ink-muted"><Layers3 className="h-4 w-4" /></div>
          <div><p className="text-sm font-medium text-ink">Connected MAX experiences</p><p className="mt-1 text-sm leading-5 text-ink-muted">Manage your account, security, and connected applications in one place.</p></div>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-glass-border bg-base-raised p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-ink-muted"><ShieldCheck className="h-4 w-4" /></div>
          <div><p className="text-sm font-medium text-ink">Security and control</p><p className="mt-1 text-sm leading-5 text-ink-muted">Your permissions and connected apps remain under your control.</p></div>
        </div>
      </div>
      <p className="mt-5 text-xs leading-5 text-ink-faint">
        By continuing, you acknowledge the <Link href="/terms-of-service" className="text-ink-muted underline underline-offset-2 hover:text-ink">Terms of Service</Link> and <Link href="/privacy-policy" className="text-ink-muted underline underline-offset-2 hover:text-ink">Privacy Policy</Link>.
      </p>
      <Link href={createAccountHref} className="mt-6 block">
        <Button size="lg" className="w-full rounded-full">Continue <ArrowRight className="h-4 w-4" /></Button>
      </Link>
    </AuthCard>
  );
}

export default function RegistrationWelcomePage() {
  return <Suspense fallback={<AuthCard title="Welcome to The MAX AI Ecosystem"><div className="h-10" /></AuthCard>}><RegistrationWelcomeContent /></Suspense>;
}
