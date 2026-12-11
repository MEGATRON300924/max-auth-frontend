"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { MaxUser, SubscriptionTier } from "@/types/api";
import { PlanIcon, ProfileRing, planIdentity } from "@/components/subscription/PlanIdentity";
import { apiClient } from "@/lib/api/client";

type EffectiveSubscription = { tier: SubscriptionTier };

export function WelcomeCard({ user }: { user: MaxUser }) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const displayName = user.displayName || user.username;
  const [tier, setTier] = useState<SubscriptionTier>(user.subscriptionTier ?? "FREE");

  useEffect(() => {
    let active = true;

    // The profile's subscriptionTier can lag behind an administrator-granted
    // plan. Use the same entitlement endpoint as Plans & subscriptions.
    apiClient.get<EffectiveSubscription>("/subscriptions/me")
      .then((subscription) => {
        if (active && subscription?.tier) setTier(subscription.tier);
      })
      .catch(() => {
        // Keep the profile value as a safe fallback if entitlement lookup fails.
      });

    return () => {
      active = false;
    };
  }, [user.id, user.subscriptionTier]);

  const tierName = planIdentity[tier]?.label ?? "Free";

  return (
    <Card className="overflow-hidden border-glass-border bg-base-raised p-0 shadow-none">
      <div className="border-b border-glass-border px-6 py-7 sm:px-8 sm:py-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ProfileRing tier={tier} size={54} className="shrink-0">
              <img src={user.avatarUrl || "/user.png"} alt={`${displayName} profile picture`}
                onError={(event) => { if (event.currentTarget.src !== new URL("/user.png", window.location.origin).href) event.currentTarget.src = "/user.png"; }}
                referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" />
            </ProfileRing>
            <div>
              <p className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">{greeting}, {displayName}<span className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-base px-2 py-0.5 text-xs font-medium text-ink"><PlanIcon tier={tier} size={14}/>{tierName}</span></p>
              <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.025em] text-ink sm:text-[32px]">Your MAX Account</h1>
              <p className="mt-1 text-sm text-ink-muted">Manage your account, security and MAX services.</p>
            </div>
          </div>
          <Badge variant="info" className="flex w-fit shrink-0 items-center gap-1.5"><PlanIcon tier={tier} size={16}/>{tierName} plan</Badge>
        </div>
      </div>
      <div className="grid grid-cols-1 divide-y divide-glass-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-6 py-5 sm:px-8"><p className="text-xs font-medium text-ink-faint">Account</p><p className="mt-1 truncate text-sm font-semibold text-ink">{user.email}</p></div>
        <div className="px-6 py-5 sm:px-8"><p className="text-xs font-medium text-ink-faint">Identity</p><p className="mt-1 text-sm font-semibold text-ink">MAX Auth protected</p></div>
        <div className="px-6 py-5 sm:px-8"><p className="text-xs font-medium text-ink-faint">Plan</p><p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink"><PlanIcon tier={tier} size={18}/>{tierName}</p></div>
      </div>
    </Card>
  );
}
