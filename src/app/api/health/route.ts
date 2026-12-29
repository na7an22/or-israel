import { NextResponse } from "next/server";
import { isAdminAuthRequired } from "@/lib/auth";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import {
  checkSupabaseConnection,
  getIntegrationModes,
} from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const modes = getIntegrationModes();
  const supabaseCheck = await checkSupabaseConnection();
  const shabbatGuard = checkShabbatGuard();

  const healthy =
    supabaseCheck.mode === "sandbox" || supabaseCheck.connected === true;

  return NextResponse.json(
    {
      ok: healthy,
      status: healthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      modes,
      security: {
        adminAuth: isAdminAuthRequired() ? "protected" : "demo_open",
        shabbatGuard: shabbatGuard.enabled ? "enabled" : "disabled",
      },
      checks: {
        supabase: supabaseCheck,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
