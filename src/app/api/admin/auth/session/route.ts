import { NextResponse } from "next/server";
import { getAdminSessionStatus } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getAdminSessionStatus();
  return NextResponse.json({
    ok: true,
    ...status,
  });
}
