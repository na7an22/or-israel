import { NextResponse } from "next/server";
import { getPublicOverview } from "@/lib/repository";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { getIntegrationStatus } from "@/lib/supabase";

export async function GET() {
  try {
    const overview = await getPublicOverview();

    return NextResponse.json({
      ok: true,
      ...overview,
      integrations: getIntegrationStatus(),
      shabbatGuard: checkShabbatGuard(),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error consultando el resumen público";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
