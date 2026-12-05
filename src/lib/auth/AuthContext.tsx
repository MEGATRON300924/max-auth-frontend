"use client";

import { createContext, useCallback, useEffect, useState, type ReactNode } from "react";
import type { MaxUser } from "@/types/api";
import { authApi } from "@/lib/api/auth";
import { apiClient } from "@/lib/api/client";
import { tokenStore } from "@/lib/api/tokenStore";
import { ApiError } from "@/lib/api/ApiError";
import { passkeyApi } from "@/lib/api/security";

interface AuthContextValue {
  user: MaxUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string, rememberMe?: boolean, mfaCode?: string) => Promise<void>;
  googleLogin: (credential: string, mfaCode?: string) => Promise<void>;
  passkeyLogin: (identifier: string, mfaCode?: string) => Promise<void>;
  register: (input: { username: string; email: string; password: string; fullName: string; displayName: string; ageConfirmed: true; ageGroup: "UNDER_16" | "AGE_16_17" | "AGE_18_PLUS"; parentEmail?: string; country: string; rememberMe?: boolean }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MaxUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const refreshUser = useCallback(async () => { const { user } = await authApi.me(); setUser(user); }, []);
  useEffect(() => { let cancelled = false; (async () => { const token = await apiClient.silentRefresh(); if (cancelled) return; if (token) { try { const { user } = await authApi.me(); if (!cancelled) setUser(user); } catch { if (!cancelled) setUser(null); } } if (!cancelled) setIsLoading(false); })(); return () => { cancelled = true; }; }, []);
  useEffect(() => tokenStore.subscribe((token) => { if (!token) setUser(null); }), []);
  const login = useCallback(async (identifier: string, password: string, rememberMe = true, mfaCode?: string) => { const { user } = await authApi.login(identifier, password, rememberMe, mfaCode); setUser(user); }, []);
  const googleLogin = useCallback(async (credential: string, mfaCode?: string) => { const { user } = await authApi.google(credential, mfaCode); setUser(user); }, []);
  const passkeyLogin = useCallback(async (identifier: string, mfaCode?: string) => { const options = await passkeyApi.authenticationOptions(identifier); const { startAuthentication } = await import("@simplewebauthn/browser"); const response = await startAuthentication({ optionsJSON: options as unknown as Parameters<typeof startAuthentication>[0]["optionsJSON"] }); const result = await passkeyApi.verifyAuthentication(identifier, response as unknown as Record<string, unknown>, mfaCode); tokenStore.set(result.accessToken); setUser(result.user); }, []);
  const register = useCallback(async (input: { username: string; email: string; password: string; fullName: string; displayName: string; ageConfirmed: true; ageGroup: "UNDER_16" | "AGE_16_17" | "AGE_18_PLUS"; parentEmail?: string; country: string; rememberMe?: boolean }) => { const { user } = await authApi.register(input); setUser(user); }, []);
  const logout = useCallback(async () => { try { await authApi.logout(); } catch (err) { if (!(err instanceof ApiError)) throw err; } finally { setUser(null); } }, []);
  return <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, login, googleLogin, passkeyLogin, register, logout, refreshUser }}>{children}</AuthContext.Provider>;
}
