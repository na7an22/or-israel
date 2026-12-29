import { NextResponse } from "next/server";
import { z } from "zod";
import { findMemberByQuery } from "@/lib/store";

const preferencesSchema = z.object({
  memberId: z.string().min(1),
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

    const member = findMemberByQuery(parsed.data.memberId);
    if (!member) {
      return NextResponse.json(
        { error: "Socio no encontrado" },
        { status: 404 }
      );
    }

    if (typeof parsed.data.notifyWhatsapp === "boolean") {
      member.notifyWhatsapp = parsed.data.notifyWhatsapp;
    }
    if (typeof parsed.data.notifyEmail === "boolean") {
      member.notifyEmail = parsed.data.notifyEmail;
    }
    if (parsed.data.phoneE164) {
      member.phoneE164 = parsed.data.phoneE164;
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
