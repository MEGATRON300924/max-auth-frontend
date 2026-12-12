"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, CalendarClock, Check, ChevronDown, ChevronUp, CreditCard, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PlanIcon, planIdentity } from "@/components/subscription/PlanIdentity";
import { apiClient } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/useAuth";
import { useToast } from "@/lib/hooks/useToast";
import type { SubscriptionTier } from "@/types/api";

type Currency = "NGN" | "USD";
type Plan = { code: SubscriptionTier; name: string; monthly: Partial<Record<Currency, number>>; limits?: Record<string, number>; features: string[] };
type SubscriptionState = {
  tier: SubscriptionTier;
  plan: Plan;
  subscription: {
    id: string;
    billingInterval: string;
    status: string;
    provider: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
};
type PlansResponse = { country: string | null; currency: Currency; provider: "PAYSTACK" | "AGENTAOS"; plans: Plan[] };
type MaxCodeUsage = { enabled: boolean; source: "MAX_ONE_INCLUDED" | "STANDALONE" | "ADDON" | null; allowance: number; used: number; remaining: number; periodStart: string; periodEnd: string };
type MaxCodeProduct = { code: "STANDALONE" | "ADDON"; name: string; price: number; currency: Currency; interval: string; allowance: number; available: boolean };
type MaxCodeCatalog = { country: string; currency: Currency; products: MaxCodeProduct[]; usage: MaxCodeUsage; maxOneIncluded: boolean; activeSubscription: { purchaseSource: "STANDALONE" | "ADDON"; status: string; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean; checkoutUrl: string | null; provider: string; amountMinor: number; currency: Currency } | null };

const planDetails: Record<SubscriptionTier, { intro: string; benefits: { title: string; summary: string; details: string[] }[] }> = {
  FREE: {
    intro: "The essentials for getting started with MAX.",
    benefits: [
      { title: "MAX AI", summary: "Access MAX Chat with the standard Free experience.", details: ["Use the MAX AI chat experience with the Free plan allowance.", "Your MAX account keeps your conversations and account identity connected across supported MAX services."] },
      { title: "MAX Desktop", summary: "Use the MAX desktop experience with Free-tier access.", details: ["Sign in with the same MAX Auth account used across the ecosystem.", "Paid-only features remain locked until you upgrade."] },
      { title: "MAX Home", summary: "Access the basic MAX Home experience.", details: ["Use the basic home experience and eligible free features.", "Premium home features require an eligible paid plan."] },
    ],
  },
  STUDENT: {
    intro: "A learning-focused plan for study, coursework and everyday AI assistance.",
    benefits: [
      { title: "MAX Student", summary: "Student workspace and learning-focused premium features.", details: ["Access the Student plan's learning workspace and eligible premium learning tools.", "Use MAX AI to help explain concepts, organise study work and support coursework.", "Student benefits are attached to your MAX Auth account and follow you across supported sign-ins."] },
      { title: "MAX AI & Desktop", summary: "Use MAX Chat and MAX Desktop with the Student plan allowance.", details: ["Student-tier AI usage and account entitlements apply when you sign in.", "Use the supported desktop experience with your MAX account."] },
    ],
  },
  PLUS: {
    intro: "More room for everyday MAX use, with expanded MAX Home access.",
    benefits: [
      { title: "MAX Home", summary: "Expanded MAX Home features for a more capable home experience.", details: ["Unlock the expanded Home feature set available to MAX Plus.", "Home access is linked to your MAX Auth identity; supported household features depend on the Home product."] },
      { title: "MAX AI & Desktop", summary: "A higher MAX AI allowance and supported desktop features.", details: ["Use MAX Chat and MAX Desktop with Plus-tier entitlements.", "Your plan is recognised through the same MAX Auth account."] },
    ],
  },
  PRO: {
    intro: "A stronger plan for professional workflows and more demanding MAX use.",
    benefits: [
      { title: "MAX AI", summary: "Professional AI usage with the Pro plan allowance.", details: ["A larger MAX AI allowance than Free, Student and Plus.", "Use MAX Chat and MAX Desktop with Pro-tier entitlements."] },
      { title: "MAX Home", summary: "Advanced MAX Home access.", details: ["Unlock the advanced Home feature set available to MAX Pro.", "Your eligible Home features are tied to your MAX Auth account."] },
    ],
  },
  ULTRA: {
    intro: "High-volume MAX usage and premium Home access.",
    benefits: [
      { title: "MAX AI", summary: "High-volume AI usage for more intensive workflows.", details: ["A larger MAX AI allowance than the lower paid tiers.", "Use MAX Chat and MAX Desktop with Ultra-tier entitlements."] },
      { title: "MAX Home", summary: "Premium MAX Home features.", details: ["Unlock the premium Home feature set available to MAX Ultra.", "Home access is connected to your MAX Auth identity."] },
    ],
  },
  ONE: {
    intro: "The unified premium membership for the eligible MAX ecosystem.",
    benefits: [
      { title: "MAX AI", summary: "Premium MAX AI access with the MAX One usage allowance.", details: ["Includes the MAX One AI allowance: 8,000 advanced credits and up to 1,500 standard messages per day.", "Use your MAX One entitlement in MAX Chat and supported MAX AI experiences."] },
      { title: "MAX Student", summary: "MAX Student premium access.", details: ["Unlock the premium Student experience and eligible learning features.", "Keep your MAX Student access connected to the same MAX Auth account."] },
      { title: "MAX Home", summary: "MAX Home premium access.", details: ["Unlock premium MAX Home features for supported home, family and device workflows.", "Your MAX Home entitlement is recognised through MAX Auth."] },
      { title: "MAX Cloud", summary: "A larger personal cloud allowance for MAX services.", details: ["Includes up to 1 TB of storage.", "Supports up to 100 uploads per day and files up to 500 MB each.", "Includes up to 100 active projects where supported."] },
      { title: "MAX Desktop", summary: "MAX Desktop premium access.", details: ["Use the premium desktop experience with your MAX One entitlement.", "Your MAX account carries the same eligible plan access across supported desktop sign-ins."] },
      { title: "Ecosystem membership", summary: "One subscription identity across eligible MAX products.", details: ["Your MAX One entitlement is shared with eligible MAX ecosystem products that support subscription benefits.", "Not every MAX product or third-party service is necessarily included; access follows each product's published MAX One eligibility."] },
    ],
  },
  BUSINESS: {
    intro: "Business account access is managed by your organisation.",
    benefits: [{ title: "Business access", summary: "Business features depend on your organisation's assigned entitlements.", details: ["Your organisation administrator controls available business features and access."] }],
  },
  ENTERPRISE: {
    intro: "Enterprise account access is managed by your organisation.",
    benefits: [{ title: "Enterprise access", summary: "Enterprise features depend on your organisation's agreement.", details: ["Your organisation administrator controls available enterprise features and access."] }],
  },
};

const usageByTier: Record<SubscriptionTier, { credits: string; messages: string; storage: string; uploads: string; file: string; projects: string }> = {
  FREE: { credits: "30", messages: "50 / day", storage: "500 MB", uploads: "5 / day", file: "25 MB", projects: "3" },
  STUDENT: { credits: "300", messages: "100 / day", storage: "20 GB", uploads: "20 / day", file: "25 MB", projects: "20" },
  PLUS: { credits: "500", messages: "150 / day", storage: "10 GB", uploads: "25 / day", file: "100 MB", projects: "10" },
  PRO: { credits: "2,000", messages: "400 / day", storage: "100 GB", uploads: "50 / day", file: "250 MB", projects: "30" },
  ULTRA: { credits: "6,000", messages: "1,000 / day", storage: "500 GB", uploads: "100 / day", file: "500 MB", projects: "100" },
  ONE: { credits: "8,000", messages: "1,500 / day", storage: "1 TB", uploads: "100 / day", file: "500 MB", projects: "100" },
  BUSINESS: { credits: "Organisation-managed", messages: "Organisation-managed", storage: "Organisation-managed", uploads: "Organisation-managed", file: "Organisation-managed", projects: "Organisation-managed" },
  ENTERPRISE: { credits: "Agreement-based", messages: "Agreement-based", storage: "Agreement-based", uploads: "Agreement-based", file: "Agreement-based", projects: "Agreement-based" },
};

const money = (amount: number | undefined, currency: Currency) => typeof amount === "number"
  ? new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", { style: "currency", currency, maximumFractionDigits: currency === "NGN" ? 0 : 2 }).format(amount)
  : "—";
const readableStatus = (status: string) => status.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function ManageSubscriptionPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [state, setState] = useState<SubscriptionState | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [maxCodeCatalog, setMaxCodeCatalog] = useState<MaxCodeCatalog | null>(null);
  const [maxCodeCanceling, setMaxCodeCanceling] = useState(false);
  const [maxCodeBuying, setMaxCodeBuying] = useState<"STANDALONE" | "ADDON" | null>(null);
  const [currency, setCurrency] = useState<Currency>(user?.country?.toUpperCase() === "NG" ? "NGN" : "USD");
  const [provider, setProvider] = useState<"PAYSTACK" | "AGENTAOS">(user?.country?.toUpperCase() === "NG" ? "PAYSTACK" : "AGENTAOS");
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    const [me, catalogue, maxCode] = await Promise.all([
      apiClient.get<SubscriptionState>("/subscriptions/me"),
      apiClient.get<PlansResponse>("/subscriptions/plans"),
      apiClient.get<MaxCodeCatalog>("/subscriptions/max-code/catalog").catch(() => null),
    ]);
    setState(me);
    setPlans(catalogue.plans);
    setCurrency(catalogue.currency);
    setProvider(catalogue.provider);
    setMaxCodeCatalog(maxCode);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get<SubscriptionState>("/subscriptions/me"),
      apiClient.get<PlansResponse>("/subscriptions/plans"),
      apiClient.get<MaxCodeCatalog>("/subscriptions/max-code/catalog"),
    ]).then(([me, catalogue, maxCode]) => {
      if (!active) return;
      setState(me);
      setPlans(catalogue.plans);
      setCurrency(catalogue.currency);
      setProvider(catalogue.provider);
      setMaxCodeCatalog(maxCode);
    }).catch((error) => {
      if (active) showToast({ title: "Couldn't load your subscription", description: error instanceof Error ? error.message : "Please try again.", variant: "error" });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [showToast]);

  const tier = state?.tier ?? "FREE";
  const identity = planIdentity[tier] ?? planIdentity.FREE;
  const usage = usageByTier[tier] ?? usageByTier.FREE;
  const hasCancellableSubscription = !!state?.subscription && ["ACTIVE", "PAST_DUE", "CANCEL_AT_PERIOD_END"].includes(state.subscription.status);
  const cancelledAtPeriodEnd = state?.subscription?.cancelAtPeriodEnd === true;
  const currentPlan = state?.plan ?? plans.find((plan) => plan.code === tier);
  const activeProvider = state?.subscription?.provider ?? provider;
  const activeCurrency: Currency = state?.subscription?.provider === "PAYSTACK" ? "NGN" : state?.subscription?.provider === "AGENTAOS" ? "USD" : currency;
  const details = planDetails[tier] ?? planDetails.FREE;

  const checkoutMaxCode = async (product: "STANDALONE" | "ADDON") => {
    setMaxCodeBuying(product);
    try {
      const result = await apiClient.post<{ authorizationUrl?: string }>("/subscriptions/max-code/checkout", { product });
      if (!result.authorizationUrl) throw new Error("MAX Auth did not return a checkout URL.");
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      showToast({ title: "Max Code checkout unavailable", description: error instanceof Error ? error.message : "Please try again later.", variant: "error" });
      setMaxCodeBuying(null);
    }
  };

  const cancelMaxCode = async () => {
    if (!window.confirm("Cancel your Max Code subscription? Your access remains active until the current paid period ends.")) return;
    setMaxCodeCanceling(true);
    try {
      await apiClient.post("/subscriptions/max-code/cancel", {});
      const catalogue = await apiClient.get<MaxCodeCatalog>("/subscriptions/max-code/catalog");
      setMaxCodeCatalog(catalogue);
      showToast({
        title: "Max Code cancellation scheduled",
        description: catalogue.activeSubscription?.currentPeriodEnd
          ? "Access remains active until " + new Date(catalogue.activeSubscription.currentPeriodEnd).toLocaleDateString() + "."
          : "Your Max Code subscription will not renew.",
        variant: "success",
      });
    } catch (error) {
      showToast({ title: "Unable to cancel Max Code", description: error instanceof Error ? error.message : "Please try again later.", variant: "error" });
    } finally {
      setMaxCodeCanceling(false);
    }
  };

  const cancel = async () => {
    setCanceling(true);
    try {
      const result = await apiClient.post<{ cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null }>("/subscriptions/cancel", {});
      await refresh();
      setCancelOpen(false);
      showToast({ title: "Subscription cancellation scheduled", description: result.currentPeriodEnd ? `Your paid access remains active until ${new Date(result.currentPeriodEnd).toLocaleDateString()}.` : "Your subscription will not renew.", variant: "success" });
    } catch (error) {
      showToast({ title: "Couldn't cancel subscription", description: error instanceof Error ? error.message : "Please try again or contact MAX support.", variant: "error" });
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Manage your plan"
        description="Review your current MAX membership, included benefits and subscription settings."
        action={<Link href="/subscription" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to plans</Link>}
      />

      {loading ? <Card><CardContent className="py-10 text-center text-sm text-ink-muted"><Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin" />Loading your MAX subscription…</CardContent></Card> : !state ? <Card><CardContent className="py-8"><p className="font-semibold text-ink">Subscription details are temporarily unavailable.</p><p className="mt-1 text-sm text-ink-muted">Your plan has not been changed. Refresh the page to try again.</p><Button className="mt-4" variant="secondary" onClick={() => window.location.reload()}>Refresh</Button></CardContent></Card> : (
        <>
          <Card>
            <CardContent className="flex flex-col gap-5 py-6 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center border border-glass-border bg-base"><PlanIcon tier={tier} size={46} /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Your current plan</p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">{currentPlan?.name ?? `MAX ${identity.label}`}</h2>
                  <p className="mt-1 text-sm text-ink-muted">{state.subscription ? `${money(currentPlan?.monthly[activeCurrency], activeCurrency)} / month · ${activeProvider}` : tier === "ONE" ? "Permanent MAX One account entitlement" : "No active recurring subscription"}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 md:items-end">
                <span className={`inline-flex w-fit items-center gap-2 border px-3 py-1.5 text-xs font-semibold ${cancelledAtPeriodEnd ? "border-amber-500/40 text-amber-600" : "border-emerald-500/30 text-emerald-600"}`}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />{cancelledAtPeriodEnd ? "Cancels at period end" : state.subscription ? readableStatus(state.subscription.status) : "Active"}
                </span>
                {state.subscription?.currentPeriodEnd && <p className="text-xs text-ink-muted">{cancelledAtPeriodEnd ? "Access ends" : "Next billing date"}: {new Date(state.subscription.currentPeriodEnd).toLocaleDateString()}</p>}
                <p className="text-xs text-ink-muted">{activeProvider === "PAYSTACK" ? "Nigerian billing · Paystack · NGN" : "International billing · AgentOS · USD"}</p>
              </div>
            </CardContent>
          </Card>

          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-ink">Your plan benefits</h2><p className="mt-1 text-sm text-ink-muted">{details.intro}</p></div><span className="text-xs text-ink-faint">Included with {identity.label}</span></div>
            <div className="grid gap-3 md:grid-cols-2">
              {details.benefits.map((benefit) => {
                const open = expanded.includes(benefit.title);
                return <Card key={benefit.title}><CardContent className="py-4">
                  <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-ink">{benefit.title}</h3><p className="mt-1 text-sm leading-6 text-ink-muted">{benefit.summary}</p></div><ShieldCheck className="h-5 w-5 shrink-0 text-ink-faint" /></div>
                  {open && <ul className="mt-3 space-y-2 border-t border-glass-border pt-3">{benefit.details.map((detail) => <li key={detail} className="flex gap-2 text-sm leading-6 text-ink-muted"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />{detail}</li>)}</ul>}
                  <button type="button" onClick={() => setExpanded((items) => open ? items.filter((item) => item !== benefit.title) : [...items, benefit.title])} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4 hover:text-brand-600">{open ? "Show less" : "Read more"}{open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}</button>
                </CardContent></Card>;
              })}
            </div>
          </section>

          <Card>
            <CardContent className="py-5">
              <div className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-ink-muted" /><h2 className="font-semibold text-ink">Usage and storage allowance</h2></div>
              <p className="mt-1 text-sm text-ink-muted">The allowance associated with your current MAX plan.</p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Advanced credits", usage.credits], ["Standard messages", usage.messages], ["Cloud storage", usage.storage],
                  ["Uploads", usage.uploads], ["Max file size", usage.file], ["Active projects", usage.projects],
                ].map(([label, value]) => <div key={label} className="border border-glass-border bg-base p-3"><p className="text-[11px] text-ink-muted">{label}</p><p className="mt-1 text-sm font-semibold text-ink">{value}</p></div>)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="font-semibold text-ink">Max Code subscription</h2><p className="mt-1 text-sm text-ink-muted">A separate coding allowance managed by MAX Auth.</p></div>
                <span className="text-xs font-semibold text-ink-muted">{maxCodeCatalog?.maxOneIncluded ? "Included with MAX One" : maxCodeCatalog?.activeSubscription?.status === "PENDING" ? "Payment pending" : maxCodeCatalog?.activeSubscription ? readableStatus(maxCodeCatalog.activeSubscription.status) : "Not subscribed"}</span>
              </div>
              {maxCodeCatalog?.activeSubscription?.status === "PENDING" ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-sm font-medium text-ink">Max Code payment pending</p><p className="mt-1 text-xs text-ink-muted">Complete the existing checkout to activate the allowance. Another checkout is blocked until this one is completed or expires.</p></div>
                  {maxCodeCatalog.activeSubscription.checkoutUrl && <Button onClick={() => window.location.assign(maxCodeCatalog.activeSubscription!.checkoutUrl!)}>Continue payment <ArrowUpRight className="ml-1 h-3.5 w-3.5" /></Button>}
                </div>
              ) : maxCodeCatalog?.usage.enabled ? (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div><p className="text-2xl font-semibold text-ink tabular-nums">{maxCodeCatalog.usage.remaining.toLocaleString()} remaining</p><p className="mt-1 text-xs text-ink-muted">{maxCodeCatalog.usage.used.toLocaleString()} of {maxCodeCatalog.usage.allowance.toLocaleString()} requests used this period</p></div>
                    <p className="text-right text-xs text-ink-muted">{maxCodeCatalog.usage.source === "MAX_ONE_INCLUDED" ? "Included with MAX One" : maxCodeCatalog.usage.source === "STANDALONE" ? "Standalone Max Code" : "Max Code add-on"}<br />Resets {new Date(maxCodeCatalog.usage.periodEnd).toLocaleDateString()}</p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-glass-hover"><div className="h-full rounded-full bg-brand-600" style={{ width: String(Math.min(100, Math.max(0, (maxCodeCatalog.usage.used / Math.max(1, maxCodeCatalog.usage.allowance)) * 100))) + "%" }} /></div>
                  {maxCodeCatalog.activeSubscription?.cancelAtPeriodEnd ? <p className="text-xs text-amber-600">Cancellation scheduled. Access ends {(maxCodeCatalog.activeSubscription.currentPeriodEnd ? new Date(maxCodeCatalog.activeSubscription.currentPeriodEnd).toLocaleDateString() : "after payment confirmation")}.</p> : maxCodeCatalog.activeSubscription ? <div className="flex justify-end"><Button variant="secondary" onClick={cancelMaxCode} disabled={maxCodeCanceling}>{maxCodeCanceling ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cancel Max Code"}</Button></div> : null}
                </>
              ) : maxCodeCatalog?.maxOneIncluded ? <p className="text-sm text-ink-muted">Max Code is included with your MAX One membership.</p> : maxCodeCatalog?.activeSubscription ? (
                <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-ink-muted">{maxCodeCatalog.activeSubscription.purchaseSource === "STANDALONE" ? "Standalone Max Code" : "Max Code add-on"} · {readableStatus(maxCodeCatalog.activeSubscription.status)}</p>{!maxCodeCatalog.activeSubscription.cancelAtPeriodEnd && <Button variant="secondary" onClick={cancelMaxCode} disabled={maxCodeCanceling}>{maxCodeCanceling ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cancel Max Code"}</Button>}</div>
              ) : <div className="grid gap-3 md:grid-cols-2">{(maxCodeCatalog?.products ?? []).filter((product) => product.available).map((product) => <div key={product.code} className="border border-glass-border bg-base p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-ink">{product.code === "STANDALONE" ? "Standalone Max Code" : "Max Code add-on"}</h3><p className="mt-1 text-xs text-ink-muted">{product.allowance.toLocaleString()} coding requests per month</p></div><span className="text-xs text-ink-muted">{product.interval}</span></div><p className="mt-4 text-2xl font-semibold text-ink">{money(product.price, product.currency)}<span className="ml-1 text-xs font-normal text-ink-muted">/ month</span></p><p className="mt-1 text-xs text-ink-muted">{product.currency === "NGN" ? "Nigeria · Paystack" : "International · AgentOS"}</p><Button className="mt-3 w-full" onClick={() => void checkoutMaxCode(product.code)} disabled={!!maxCodeBuying}>{maxCodeBuying === product.code ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Subscribe <ArrowUpRight className="ml-1 h-3.5 w-3.5" /></>}</Button></div>)}{(maxCodeCatalog?.products ?? []).every((product) => !product.available) && <p className="text-sm text-ink-muted">Max Code is unavailable for this account. Check your MAX plan eligibility or contact support.</p>}</div>}
            </CardContent>
          </Card>

          <section className="space-y-3">
            <div><h2 className="text-lg font-semibold text-ink">Explore other plans</h2><p className="mt-1 text-sm text-ink-muted">Compare the available memberships and choose the one that fits your needs.</p></div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {plans.filter((plan) => plan.code !== tier && plan.code !== "FREE").map((plan) => <Card key={plan.code}><CardContent className="flex h-full flex-col py-4">
                <div className="flex items-center gap-3"><PlanIcon tier={plan.code} size={34} /><div><h3 className="font-semibold text-ink">{plan.name}</h3><p className="text-xs text-ink-muted">{money(plan.monthly[currency], currency)} / month</p></div></div>
                <ul className="my-3 flex-1 space-y-1.5">{plan.features.slice(0, 4).map((feature) => <li key={feature} className="flex gap-2 text-xs text-ink-muted"><Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />{feature}</li>)}</ul>
                <Link href={`/subscription?plan=${plan.code}`} className="inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4">Explore plan <ArrowUpRight className="h-3.5 w-3.5" /></Link>
              </CardContent></Card>)}
            </div>
          </section>

          <Card>
            <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-semibold text-ink">Subscription settings</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">Cancellation is scheduled with your payment provider. You keep your paid benefits until the end of the period you've already paid for; MAX Auth does not issue an immediate cancellation or refund.</p></div>
              {hasCancellableSubscription && !cancelledAtPeriodEnd ? <Button variant="danger" onClick={() => setCancelOpen(true)}><XCircle className="h-4 w-4" /> Cancel subscription</Button> : cancelledAtPeriodEnd ? <span className="text-xs font-semibold text-amber-600">Cancellation scheduled</span> : <span className="text-xs text-ink-muted">No recurring subscription to cancel</span>}
            </CardContent>
          </Card>
          <p className="flex items-start gap-2 text-xs leading-5 text-ink-faint"><CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />Your plan and renewal information is supplied by MAX Auth. If your payment provider has not yet linked a recurring subscription, contact MAX support before making another payment.</p>
        </>
      )}

      <Modal open={cancelOpen} onClose={() => !canceling && setCancelOpen(false)} title="Cancel your MAX subscription" description="This stops future renewals without removing the time you've already paid for.">
        <div className="space-y-4">
          <div className="border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-6 text-ink-muted">
            Your {currentPlan?.name ?? identity.label} benefits remain active{state?.subscription?.currentPeriodEnd ? ` until ${new Date(state.subscription.currentPeriodEnd).toLocaleDateString()}` : " until the end of the current billing period"}. After that, your account returns to the Free plan unless you choose another plan.
          </div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={canceling}>Keep my plan</Button><Button variant="danger" onClick={cancel} isLoading={canceling}>Confirm cancellation</Button></div>
        </div>
      </Modal>
    </div>
  );
}
