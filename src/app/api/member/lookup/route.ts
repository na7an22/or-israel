import { NextResponse } from "next/server";
import { z } from "zod";
import { setMemberSessionCookie } from "@/lib/auth";
import { getAppBaseUrl } from "@/lib/format";
import {
  findMemberByQuery,
  getMemberPortalData,
  listDemoMemberOptions,
} from "@/lib/repository";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { isSupabaseConfigured } from "@/lib/supabase";

const lookupSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(4, "Ingresa tu correo electrónico, WhatsApp (10 dígitos) o código de socio."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = lookupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Ingresa un correo, teléfono o código de socio válido.",
        },
        { status: 400 }
      );
    }

    const member = await findMemberByQuery(parsed.data.identifier);
    if (!member) {
      return NextResponse.json(
        {
          error:
            "No encontramos una cuenta registrada con ese correo, teléfono WhatsApp o código de socio.",
        },
        { status: 404 }
      );
    }

    const portal = await getMemberPortalData(member.id);
    if (!portal) {
      return NextResponse.json(
        { error: "No pudimos cargar los datos de tu cuenta." },
        { status: 404 }
      );
    }

    const demoMembers = await listDemoMemberOptions();
    const response = NextResponse.json({
      ok: true,
      authenticated: true,
      mode: isSupabaseConfigured() ? "live" : "sandbox",
      ...portal,
      referralUrl: `${getAppBaseUrl()}/?ref=${portal.member.referralCode}`,
      shabbatGuard: checkShabbatGuard(),
      demoMembers,
    });

    setMemberSessionCookie(response, portal.member.id);
    return response;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error consultando la cuenta del socio";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
