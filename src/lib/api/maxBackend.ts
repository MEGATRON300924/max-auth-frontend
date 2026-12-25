/**
 * Resolve the MAX Backend API origin used by server-side dashboard proxies.
 *
 * Older deployments may still provide the legacy api.max-ai.name.ng host or
 * an API-prefixed path. The backend itself owns the /api/v1 prefix, so retain
 * only the origin here and append that prefix exactly once.
 */
export function resolveMaxBackendApiUrl(configured?: string): string {
  const value = configured?.trim() || "https://ai.max-ai.name.ng";
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
    throw new Error("MAX_BACKEND_API_URL must use HTTPS");
  }

  if (parsed.hostname === "api.max-ai.name.ng") {
    parsed.hostname = "ai.max-ai.name.ng";
  }

  return `${parsed.origin}/api/v1`;
}

export const MAX_BACKEND_API_URL = resolveMaxBackendApiUrl(
  process.env.MAX_BACKEND_API_URL,
);
