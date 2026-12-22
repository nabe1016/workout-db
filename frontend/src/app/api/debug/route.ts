import { NextResponse } from "next/server";

export async function GET() {
  const origin = process.env.API_ORIGIN ?? "(not set)";
  const tokenSet = !!process.env.API_TOKEN;
  let flaskStatus: number | null = null;
  let flaskError: string | null = null;

  try {
    const r = await fetch(`${origin}/api/v1/sessions?limit=1`, {
      headers: { Authorization: `Bearer ${process.env.API_TOKEN}` },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    flaskStatus = r.status;
  } catch (e: unknown) {
    flaskError = e instanceof Error ? e.message : String(e);
  }

  // Also test DELETE (session id 0 should return 404 from Flask if reachable)
  let deleteStatus: number | null = null;
  let deleteError: string | null = null;
  try {
    const r = await fetch(`${origin}/api/v1/sessions/0`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${process.env.API_TOKEN}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    deleteStatus = r.status;
  } catch (e: unknown) {
    deleteError = e instanceof Error ? e.message : String(e);
  }

  return NextResponse.json({ origin, tokenSet, flaskStatus, flaskError, deleteStatus, deleteError });
}
