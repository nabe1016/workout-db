/**
 * Server-side proxy to Flask /api/v1/*.
 * - API_TOKEN injected as Authorization header (never exposed to browser)
 * - Cookie auth: requires valid session cookie when APP_PASSWORD is set
 * - Path traversal prevention: rejects paths containing ".."
 */
import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth-server";

const API_ORIGIN = process.env.API_ORIGIN ?? "http://127.0.0.1:5000";
const API_TOKEN = process.env.API_TOKEN ?? "";

async function proxy(req: NextRequest, path: string[]): Promise<NextResponse> {
  // Block path traversal attempts
  if (path.some((seg) => seg.includes(".."))) {
    return NextResponse.json(
      { error: { code: "bad_request", message: "Invalid path" } },
      { status: 400 }
    );
  }

  // Require valid session cookie when APP_PASSWORD is configured
  if (!(await isAuthenticated())) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "Authentication required" } },
      { status: 401 }
    );
  }

  const upstream = `${API_ORIGIN}/api/v1/${path.join("/")}${req.nextUrl.search}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (API_TOKEN) {
    headers["Authorization"] = `Bearer ${API_TOKEN}`;
  }

  const bodyText =
    req.method !== "GET" && req.method !== "HEAD"
      ? await req.text()
      : undefined;
  // Send undefined (no body) when body is empty to avoid UND_ERR_REQ_CONTENT_LENGTH_MISMATCH
  const body = bodyText || undefined;

  console.log(`[proxy] ${req.method} ${upstream}`);
  let res: Response;
  try {
    res = await fetch(upstream, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    console.log(`[proxy] ${req.method} ${upstream} → ${res.status}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "upstream unreachable";
    console.error(`[proxy] ${req.method} ${upstream} threw: ${msg}`, err);
    return NextResponse.json(
      { error: { code: "upstream_error", message: `[${upstream}] ${msg}` } },
      { status: 502 }
    );
  }

  if (res.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const data = await res.text();
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(req, path);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(req, path);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(req, path);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(req, path);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(req, path);
}
