import { NextRequest, NextResponse } from "next/server";

const MAX_BACKEND_API_URL = (
  process.env.MAX_BACKEND_API_URL || "https://api.max-ai.name.ng/beta/api/v1"
).replace(/\\/+$/, "");

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ businessId: string }> },
) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { businessId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(businessId)) {
    return NextResponse.json({ error: "Invalid organisation ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const upstream = await fetch(
      `${MAX_BACKEND_API_URL}/school-organisations/${encodeURIComponent(businessId)}/verification-sync`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: authorization,
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
    const payload = await upstream.json().catch(() => ({ error: "Invalid MAX Backend response" }));
    return NextResponse.json(payload, {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "School approval synchronisation is unavailable" }, { status: 503 });
  }
}
