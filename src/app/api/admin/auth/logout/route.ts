import { NextResponse } from "next/server";
import { clearAdminSessionCookie, isAdminAuthRequired } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({
    ok: true,
    authenticated: !isAdminAuthRequired(),
  });
  clearAdminSessionCookie(response);
  return response;
}
