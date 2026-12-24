import { NextRequest, NextResponse } from "next/server";

const MAX_BACKEND_API_URL = (
  process.env.MAX_BACKEND_API_URL || "https://api.max-ai.name.ng/beta/api/v1"
).replace(/\\/+$/, "");

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const upstream = await fetch(`${MAX_BACKEND_API_URL}/schools/applications/pending`, {
      headers: { Accept: "application/json", Authorization: authorization },
      cache: "no-store",
    });
    const payload = await upstream.json().catch(() => ({ error: "Invalid MAX Backend response" }));
    return NextResponse.json(payload, {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "School verification service is unavailable" }, { status: 503 });
  }
}
