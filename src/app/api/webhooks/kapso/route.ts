import crypto from "crypto";
import { NextResponse } from "next/server";
import { normalizeMexicanPhone } from "@/lib/format";
import { runGrokAssistant } from "@/lib/grok";
import { sendKapsoWhatsApp, verifyKapsoWebhookSignature } from "@/lib/kapso";
import { findMemberByQuery, recordWebhookIdempotency } from "@/lib/repository";

export async function GET() {
  return NextResponse.json({
    ok: true,
    provider: "kapso",
    configured: Boolean(
      process.env.KAPSO_API_KEY && process.env.KAPSO_PHONE_NUMBER_ID
    ),
  });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-webhook-signature");

    if (!verifyKapsoWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Firma X-Webhook-Signature de Kapso inválida" },
        { status: 401 }
      );
    }

    const payload = rawBody ? JSON.parse(rawBody) : {};

    // Soporta estructura de webhook de Kapso (whatsapp.message.received) con wa_id, phone_number o BSUID
    const messageObj =
      payload?.data?.message || payload?.message || payload || {};
    const contactObj = payload?.data?.contact || payload?.contact || {};

    const externalEventId = String(
      payload?.id ||
        messageObj?.id ||
        `kapso_evt_${crypto.randomBytes(4).toString("hex")}`
    );

    const { alreadyProcessed } = await recordWebhookIdempotency({
      provider: "kapso",
      externalEventId,
      eventType: String(payload?.event || "whatsapp.message.received"),
      rawPayload: rawBody || "{}",
    });

    if (alreadyProcessed) {
      return NextResponse.json({ ok: true, idempotent: true });
    }

    const textBody = String(
      messageObj?.text?.body ||
        messageObj?.body ||
        payload?.text ||
        ""
    ).trim();

    if (!textBody) {
      return NextResponse.json({
        ok: true,
        ignored: true,
        reason: "Evento sin texto entrante.",
      });
    }

    const rawPhone = String(
      contactObj?.phone_number ||
        contactObj?.wa_id ||
        messageObj?.from ||
        payload?.from ||
        "+525512345678"
    );
    const bsuid = String(
      contactObj?.business_scoped_user_id || payload?.bsuid || ""
    ).trim();

    const phoneE164 = normalizeMexicanPhone(rawPhone);
    const matchedMember =
      (bsuid ? await findMemberByQuery(bsuid) : null) ||
      (await findMemberByQuery(phoneE164));

    const assistantResult = await runGrokAssistant({
      messages: [{ role: "user", content: textBody }],
      memberIdentifier: matchedMember?.email || bsuid || phoneE164,
    });

    const delivery = await sendKapsoWhatsApp({
      memberId: matchedMember?.id ?? null,
      memberName:
        matchedMember?.fullName ||
        contactObj?.profile?.name ||
        "Visitante WhatsApp",
      toPhoneE164: phoneE164,
      template: "assistant_reply",
      variables: {
        customText: assistantResult.reply,
      },
      // Las respuestas reactivas a mensajes del usuario sí se responden directamente
      respectShabbatGuard: false,
    });

    return NextResponse.json({
      ok: true,
      deliveryMode: delivery.mode,
      assistantMode: assistantResult.mode,
      model: assistantResult.model,
      reply: assistantResult.reply,
      toolCalls: assistantResult.toolCalls,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error procesando webhook de Kapso";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
