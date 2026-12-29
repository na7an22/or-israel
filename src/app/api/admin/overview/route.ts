import { NextResponse } from "next/server";
import { getAdminSessionStatus, requireAdminAuth } from "@/lib/auth";
import { getAdminOverview } from "@/lib/repository";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { getIntegrationStatus } from "@/lib/supabase";

export async function GET() {
  const authError = await requireAdminAuth();
  if (authError) return authError;

  try {
    const [overview, adminAuth] = await Promise.all([
      getAdminOverview(),
      getAdminSessionStatus(),
    ]);

    return NextResponse.json({
      ok: true,
      ...overview,
      adminAuth,
      integrations: getIntegrationStatus(),
      shabbatGuard: checkShabbatGuard(),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error cargando el panel de administración";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
