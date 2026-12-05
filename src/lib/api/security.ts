import { apiClient } from "./client";
import type { AuditLogEntry, ConnectedAccount, OAuthClient, OAuthConsent, OAuthClientConfig, OAuthClientConfigUpdate, OAuthPermission } from "@/types/api";

export const securityApi = {
  auditLogs() { return apiClient.get<{ logs: AuditLogEntry[] }>("/security/audit-logs"); },
};
export interface PasskeyRecord { id: string; deviceLabel: string | null; transports: string[]; createdAt: string; lastUsedAt: string | null; }
export const passkeyApi = {
  list() { return apiClient.get<{ passkeys: PasskeyRecord[] }>("/passkeys"); },
  registrationOptions() { return apiClient.post<Record<string, unknown>>("/passkeys/registration/options", {}); },
  verifyRegistration(response: Record<string, unknown>, label?: string) { return apiClient.post<{ verified: boolean }>("/passkeys/registration/verify", { response, label }); },
  authenticationOptions(identifier: string) { return apiClient.post<Record<string, unknown>>("/passkeys/authentication/options", { identifier }, { skipAuth: true }); },
  verifyAuthentication(identifier: string, response: Record<string, unknown>, mfaCode?: string) {
    return apiClient.post<{ user: import("@/types/api").MaxUser; accessToken: string }>("/passkeys/authentication/verify", { identifier, response, ...(mfaCode ? { mfaCode } : {}) }, { skipAuth: true });
  },
  remove(id: string) { return apiClient.delete<{ message: string }>(`/passkeys/${encodeURIComponent(id)}`); },
};
export const connectedAccountsApi = {
  list() { return apiClient.get<{ accounts: ConnectedAccount[] }>("/connected-accounts"); },
  unlink(accountId: string) { return apiClient.delete<{ message: string }>(`/connected-accounts/${accountId}`); },
  spotifyConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/spotify/connect"); },
  spotifyRefresh() { return apiClient.post<{ account: ConnectedAccount }>("/connected-accounts/spotify/refresh", {}); },
  googleCalendarConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/google/calendar/connect"); },
  youTubeMusicConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/google/youtube-music/connect"); },
  googleConnect(credential: string) { return apiClient.post<{ message: string }>("/auth/google/connect", { credential }); },
  discordConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/discord/connect"); },
  discordMe() { return apiClient.get<{ profile: Record<string, unknown> }>("/connected-accounts/discord/me"); },
  discordGuilds() { return apiClient.get<{ guilds: Array<Record<string, unknown>> }>("/connected-accounts/discord/guilds"); },
  microsoftConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/microsoft/connect"); },
  githubConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/github/connect"); },
  githubMe() { return apiClient.get<{ profile: Record<string, unknown> }>("/connected-accounts/github/me"); },
  githubRepos() { return apiClient.get<{ repos: Array<Record<string, unknown>> }>("/connected-accounts/github/repos"); },
  xConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/x/connect"); },
  xMe() { return apiClient.get<{ profile: Record<string, unknown> }>("/connected-accounts/x/me"); },
  xPosts() { return apiClient.get<{ posts: Record<string, unknown> }>("/connected-accounts/x/posts"); },
  instagramConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/instagram/connect"); },
  instagramMe() { return apiClient.get<{ profile: Record<string, unknown> }>("/connected-accounts/instagram/me"); },
  tiktokConnect() { return apiClient.get<{ authorizationUrl: string }>("/connected-accounts/tiktok/connect"); },
  tiktokMe() { return apiClient.get<{ profile: Record<string, unknown> }>("/connected-accounts/tiktok/me"); },
  tiktokVideos() { return apiClient.get<{ videos: Array<Record<string, unknown>>; cursor?: string; has_more?: boolean }>("/connected-accounts/tiktok/videos"); },
  tiktokRefresh() { return apiClient.post<{ status: "refreshed" }>("/connected-accounts/tiktok/refresh", {}); },
};
export const oauthApi = {
  listClients() { return apiClient.get<{ clients: OAuthClient[] }>("/oauth/clients"); },
  createClient(data: { name: string; redirectUris: string[]; scopes: OAuthPermission[]; isConfidential?: boolean }) { return apiClient.post<{ client: OAuthClient; clientSecret?: string }>("/oauth/clients", data); },
  updateClient(clientId: string, data: { name?: string; redirectUris?: string[]; scopes?: OAuthPermission[]; isConfidential?: boolean }) { return apiClient.patch<{ client: OAuthClient }>(`/oauth/clients/${clientId}`, data); },
  getClientConfig(clientId: string) { return apiClient.get<{ config: OAuthClientConfig }>(`/oauth/clients/${clientId}/config`); },
  updateClientConfig(clientId: string, data: OAuthClientConfigUpdate) { return apiClient.put<{ config: OAuthClientConfig }>(`/oauth/clients/${clientId}/config`, data); },
  verifyManifest(clientId: string) { return apiClient.post<{ verified: boolean; checks: Record<string, boolean> }>(`/oauth/clients/${clientId}/verify-manifest`, {}); },
  rotateClientSecret(clientId: string) { return apiClient.post<{ clientId: string; clientSecret: string }>(`/oauth/clients/${clientId}/rotate-secret`, {}); },
  revokeClient(clientId: string) { return apiClient.delete<{ client: OAuthClient }>(`/oauth/clients/${clientId}`); },
  listConsents() { return apiClient.get<{ consents: OAuthConsent[] }>("/oauth/consents"); },
  revokeConsent(consentId: string) { return apiClient.delete<{ message: string }>(`/oauth/consents/${consentId}`); },
};

export interface OAuthClientTestResult { valid: boolean; clientId: string; client?: { clientId: string; name: string; websiteUrl: string | null; logoUrl: string | null; applicationType: string | null; verificationStatus: string }; checks: { key: string; label: string; ok: boolean; detail: string }[]; allowedScopes?: string[]; redirectUris?: string[]; }
export async function testOAuthClient(clientId: string, redirectUri: string, scopes: OAuthPermission[]) { const params = new URLSearchParams({ client_id: clientId }); if (redirectUri.trim()) params.set("redirect_uri", redirectUri.trim()); if (scopes.length) params.set("scope", scopes.join(" ")); const response = await fetch(`https://auth.max-ai.name.ng/api/v1/oauth/client-tester?${params.toString()}`, { method: "GET", credentials: "include", headers: { Accept: "application/json" } }); const body = await response.json(); if (!response.ok) throw new Error(body?.error?.message || "Client test failed"); return body.data as OAuthClientTestResult; }
