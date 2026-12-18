import { NextRequest, NextResponse } from "next/server";
import { verifyPassword, setSessionCookie } from "@/lib/auth-server";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const data = await req.json().catch(() => ({}));
  const password: string = data?.password ?? "";

  if (!verifyPassword(password)) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "パスワードが違います" } },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ ok: true });
  setSessionCookie(res);
  return res;
}
