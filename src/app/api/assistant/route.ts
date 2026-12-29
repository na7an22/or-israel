import { NextResponse } from "next/server";
import { z } from "zod";
import { runGrokAssistant } from "@/lib/grok";

const assistantRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1),
  memberIdentifier: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = assistantRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Solicitud de chat inválida", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await runGrokAssistant({
      messages: parsed.data.messages,
      memberIdentifier: parsed.data.memberIdentifier,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error en el asistente de Or Israel";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
