import { NextResponse } from "next/server";
import { clearMemberSessionCookie } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true, authenticated: false });
  clearMemberSessionCookie(response);
  return response;
}
