import { timingSafeEqual, createHmac, createHash } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const AUTH_SECRET = process.env.AUTH_SECRET ?? "";
const APP_PASSWORD = process.env.APP_PASSWORD ?? "";
const IS_PRODUCTION =
  process.env.RAILWAY_ENVIRONMENT === "production" ||
  process.env.NODE_ENV === "production";
const COOKIE_NAME = "workout_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Derive a signed session token from APP_PASSWORD + AUTH_SECRET. */
export function deriveToken(): string {
  return createHmac("sha256", AUTH_SECRET).update(APP_PASSWORD).digest("hex");
}

/** Hash to fixed 32 bytes so timingSafeEqual never throws RangeError. */
function sha256(s: string): Buffer {
  return createHash("sha256").update(s).digest();
}

/** Verify password matches APP_PASSWORD in constant time. */
export function verifyPassword(input: string): boolean {
  // production: fail-close — require APP_PASSWORD to be configured
  if (!APP_PASSWORD) return !IS_PRODUCTION;
  // production: also require AUTH_SECRET — without it Cookie is useless anyway
  if (IS_PRODUCTION && !AUTH_SECRET) return false;
  return timingSafeEqual(sha256(input), sha256(APP_PASSWORD));
}

/** Check if the current request has a valid session cookie. */
export async function isAuthenticated(): Promise<boolean> {
  // production: fail-close — require both secrets to be configured
  if (!APP_PASSWORD || !AUTH_SECRET) return !IS_PRODUCTION;
  const jar = await cookies();
  const cookie = jar.get(COOKIE_NAME);
  if (!cookie) return false;
  return timingSafeEqual(sha256(cookie.value), sha256(deriveToken()));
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
