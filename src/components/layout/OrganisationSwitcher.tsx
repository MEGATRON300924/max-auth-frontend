"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, ChevronDown, Loader2 } from "lucide-react";
import { Dropdown, DropdownItem } from "@/components/ui/Dropdown";
import { useAuth } from "@/lib/auth/useAuth";
import { useToast } from "@/lib/hooks/useToast";
import { apiClient } from "@/lib/api/client";
import { tokenStore } from "@/lib/api/tokenStore";

type OrganisationMembership = {
  id: string;
  role: string;
  status: string;
  isActive: boolean;
  joinedAt: string;
};

type Organisation = {
  id: string;
  businessId: string;
  name: string;
  legalName?: string;
  organisationType: string;
  businessType: string;
  status: string;
  verificationStatus: string;
  logoUrl?: string | null;
  membership: OrganisationMembership;
};

type OrganisationContext = {
  activeOrganisationId: string | null;
  organisations: Organisation[];
};

type SchoolMembership = {
  id: string;
  role: string;
  status: string;
  school: {
    id: string;
    name: string;
    slug: string;
    organisation?: { id?: string; displayName?: string } | null;
  };
};

function formatRole(role: string) {
  return role.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function loadSchoolMemberships(): Promise<SchoolMembership[]> {
  let accessToken = tokenStore.get() || await apiClient.silentRefresh();
  if (!accessToken) return [];

  const request = () => fetch("/api/organisation-school-memberships", {
    headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  let response = await request();
  if (response.status === 401) {
    accessToken = await apiClient.silentRefresh();
    if (accessToken) response = await request();
  }
  if (!response.ok) return [];

  const payload = await response.json() as { data?: SchoolMembership[] };
  return Array.isArray(payload.data) ? payload.data : [];
}

export function OrganisationSwitcher() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [context, setContext] = useState<OrganisationContext | null>(null);
  const [schoolMemberships, setSchoolMemberships] = useState<SchoolMembership[]>([]);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);

  const loadContext = useCallback(async (activeOrganisationId?: string) => {
    const query = activeOrganisationId
      ? `?activeOrganisationId=${encodeURIComponent(activeOrganisationId)}`
      : "";
    const data = await apiClient.get<OrganisationContext>(`/businesses/context${query}`);
    setContext(data);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setContext(null);
      setSchoolMemberships([]);
      return;
    }

    let active = true;
    setLoading(true);
    Promise.all([
      apiClient.get<OrganisationContext>("/businesses/context"),
      loadSchoolMemberships(),
    ]).then(async ([organisationContext, memberships]) => {
      if (!active) return;
      let resolvedContext = organisationContext;
      if (!resolvedContext.activeOrganisationId) {
        const firstActive = resolvedContext.organisations.find(
          (organisation) => organisation.membership.isActive && organisation.status === "ACTIVE",
        );
        if (firstActive) {
          resolvedContext = await apiClient.get<OrganisationContext>(
            `/businesses/context?activeOrganisationId=${encodeURIComponent(firstActive.id)}`,
          );
        }
      }
      if (!active) return;
      setContext(resolvedContext);
      setSchoolMemberships(memberships);
    }).catch(() => {
      if (active) setContext(null);
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [isAuthenticated]);

  const selected = useMemo(
    () => context?.organisations.find((organisation) => organisation.id === context.activeOrganisationId) ?? null,
    [context],
  );

  const schoolMembership = useMemo(() => {
    if (!selected || selected.organisationType !== "EDUCATION") return null;
    return schoolMemberships.find((membership) => membership.school.organisation?.id === selected.id) ?? null;
  }, [schoolMemberships, selected]);

  const roleLabel = selected
    ? selected.organisationType === "EDUCATION"
      ? schoolMembership ? formatRole(schoolMembership.role) : "School access pending"
      : formatRole(selected.membership.role)
    : "";

  const selectOrganisation = async (organisation: Organisation) => {
    if (organisation.id === selected?.id) return;
    setSwitching(true);
    try {
      await loadContext(organisation.id);
    } catch (error) {
      showToast({
        title: "Couldn't switch organisation",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSwitching(false);
    }
  };

  if (!isAuthenticated || (!loading && !context?.organisations.length)) return null;

  return (
    <Dropdown align="right" className="w-[min(22rem,calc(100vw-2rem))] max-h-[min(70vh,28rem)] overflow-y-auto" trigger={
      <button
        type="button"
        aria-label={selected ? `Active organisation: ${selected.name}. ${roleLabel}. Change organisation` : "Loading organisations"}
        className="flex h-9 max-w-[min(15rem,42vw)] items-center gap-2 border border-glass-border bg-base-raised px-2 text-left hover:bg-glass-hover"
        disabled={loading || switching}
      >
        {selected?.organisationType === "EDUCATION" ? (
          <img src={selected.logoUrl || "/building-icon.svg"} alt="" className="h-6 w-6 shrink-0 rounded-sm object-contain" />
        ) : selected?.logoUrl ? (
          <img src={selected.logoUrl} alt="" className="h-6 w-6 shrink-0 rounded-sm object-cover" />
        ) : (
          <Building2 className="h-4 w-4 shrink-0 text-ink-muted" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-ink">
            {loading ? "Loading organisations" : selected?.name || "Organisation"}
          </span>
          {selected && <span className="block truncate text-[10px] text-ink-muted">{roleLabel}</span>}
        </span>
        {loading || switching ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-ink-muted" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />}
      </button>
    }>
      <div className="px-3 pb-2 pt-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Your organisations</p>
      </div>
      {context?.organisations.filter((organisation) => organisation.membership.isActive && organisation.status === "ACTIVE").map((organisation) => {
        const isActive = organisation.id === selected?.id;
        const school = organisation.organisationType === "EDUCATION"
          ? schoolMemberships.find((membership) => membership.school.organisation?.id === organisation.id)
          : null;
        const role = organisation.organisationType === "EDUCATION"
          ? school ? formatRole(school.role) : "School access pending"
          : formatRole(organisation.membership.role);

        return (
          <DropdownItem key={organisation.id} onClick={() => void selectOrganisation(organisation)}>
            {organisation.organisationType === "EDUCATION" ? (
              <img src={organisation.logoUrl || "/building-icon.svg"} alt="" className="h-7 w-7 shrink-0 rounded-sm object-contain" />
            ) : organisation.logoUrl ? (
              <img src={organisation.logoUrl} alt="" className="h-7 w-7 shrink-0 rounded-sm object-cover" />
            ) : (
              <Building2 className="h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-ink">{organisation.name}</span>
              <span className="block text-[11px] text-ink-muted">{role}</span>
            </span>
            {isActive && <span className="ml-auto text-[10px] font-semibold text-ink">Active</span>}
          </DropdownItem>
        );
      })}
      {switching && <div className="flex items-center gap-2 px-3 py-2 text-xs text-ink-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Switching organisation…</div>}
    </Dropdown>
  );
}
