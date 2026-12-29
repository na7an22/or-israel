import { NextResponse } from "next/server";
import { z } from "zod";
import { getMemberSessionFromCookies } from "@/lib/auth";
import { updateMemberPreferences } from "@/lib/repository";
import { isSupabaseConfigured } from "@/lib/supabase";

const preferencesSchema = z.object({
  memberId: z.string().min(1).optional(),
  notifyWhatsapp: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
  phoneE164: z.string().min(8).optional(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = preferencesSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Preferencias inválidas", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const session = await getMemberSessionFromCookies();
    const liveMode = isSupabaseConfigured();

    if (liveMode) {
      if (!session) {
        return NextResponse.json(
          {
            error:
              "Inicia consulta con tu correo, teléfono o código de socio antes de actualizar tus preferencias.",
          },
          { status: 401 }
        );
      }
      if (parsed.data.memberId && parsed.data.memberId !== session.memberId) {
        return NextResponse.json(
          { error: "No autorizado para modificar preferencias de otro socio." },
          { status: 403 }
        );
      }
    }

    const targetMemberId = liveMode
      ? session!.memberId
      : parsed.data.memberId || session?.memberId;

    if (!targetMemberId) {
      return NextResponse.json(
        { error: "Se requiere identificar al socio." },
        { status: 400 }
      );
    }

    const member = await updateMemberPreferences({
      memberId: targetMemberId,
      notifyWhatsapp: parsed.data.notifyWhatsapp,
      notifyEmail: parsed.data.notifyEmail,
      phoneE164: parsed.data.phoneE164,
    });

    if (!member) {
      return NextResponse.json(
        { error: "Socio no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, member });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error actualizando preferencias";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
