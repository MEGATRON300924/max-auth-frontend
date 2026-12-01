"use client";
import type { SubscriptionTier } from "@/types/api";\nimport type { ReactNode } from "react";

export const planIdentity: Record<SubscriptionTier, { label: string; icon: string; accent: string; paid: boolean }> = {
  FREE: { label: "Free", icon: "/plans/max-ai-logo.svg", accent: "#9299a5", paid: false },
  STUDENT: { label: "Student", icon: "/plans/graduation-cap.svg", accent: "#43a9ff", paid: true },
  PLUS: { label: "Plus", icon: "/plans/plus.svg", accent: "#24c5d9", paid: true },
  PRO: { label: "Pro", icon: "/plans/pro-shield.svg", accent: "#9171ff", paid: true },
  ULTRA: { label: "Ultra", icon: "/plans/ultra-logo.svg", accent: "#f3a640", paid: true },
  ONE: { label: "One", icon: "/plans/number-1.svg", accent: "#d9e1ed", paid: true },
  BUSINESS: { label: "Business", icon: "/plans/max-ai-logo.svg", accent: "#9299a5", paid: false },
  ENTERPRISE: { label: "Enterprise", icon: "/plans/max-ai-logo.svg", accent: "#9299a5", paid: false },
};

export function PlanIcon({ tier, size = 18, className = "" }: { tier: SubscriptionTier; size?: number; className?: string }) {
  const identity = planIdentity[tier] ?? planIdentity.FREE;
  return <img src={identity.icon} width={size} height={size} alt="" aria-hidden="true" className={className} style={{ objectFit: "contain" }} />;
}

export function PlanLabel({ tier, className = "" }: { tier: SubscriptionTier; className?: string }) {
  const identity = planIdentity[tier] ?? planIdentity.FREE;
  return <span className={`inline-flex items-center gap-1.5 ${className}`}><PlanIcon tier={tier} size={17}/>{identity.label}</span>;
}

/** Single MAX-colour ring design; shown only for paid subscriptions. */
export function ProfileRing({ tier, children, size = 48, className = "" }: { tier: SubscriptionTier; children: ReactNode; size?: number; className?: string }) {
  const paid = planIdentity[tier]?.paid;
  if (!paid) return <span className={`inline-flex rounded-full ${className}`} style={{ width: size, height: size }}>{children}</span>;
  return <span className={`inline-flex rounded-full p-[2.5px] ${className}`} style={{ width: size, height: size, background: "conic-gradient(from 20deg, #4ca9ff, #8a68f5, #e65ec8, #25c8d7, #4ca9ff)" }}>
    <span className="flex h-full w-full rounded-full bg-base p-[2px]">{children}</span>
  </span>;
}
