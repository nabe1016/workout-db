import { timingSafeEqual, createHmac } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const AUTH_SECRET = process.env.AUTH_SECRET ?? "";
const APP_PASSWORD = process.env.APP_PASSWORD ?? "";
const COOKIE_NAME = "workout_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Derive a signed session token from APP_PASSWORD + AUTH_SECRET. */
export function deriveToken(): string {
  return createHmac("sha256", AUTH_SECRET).update(APP_PASSWORD).digest("hex");
}

/** Verify password matches APP_PASSWORD in constant time. */
export function verifyPassword(input: string): boolean {
  if (!APP_PASSWORD) return true; // dev mode — no password required
  try {
    return timingSafeEqual(Buffer.from(input), Buffer.from(APP_PASSWORD));
  } catch {
    return false;
  }
}

/** Check if the current request has a valid session cookie. */
export async function isAuthenticated(): Promise<boolean> {
  if (!APP_PASSWORD || !AUTH_SECRET) return true; // dev mode — no auth
  const jar = await cookies();
  const cookie = jar.get(COOKIE_NAME);
  if (!cookie) return false;
  try {
    return timingSafeEqual(Buffer.from(cookie.value), Buffer.from(deriveToken()));
  } catch {
    return false;
  }
}

/** Set the HttpOnly session cookie on a response. */
export function setSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE_NAME, deriveToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: COOKIE_MAX_AGE,
    path: "/",
  });
}

/** Clear the session cookie. */
export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE_NAME, "", { maxAge: 0, path: "/" });
}
