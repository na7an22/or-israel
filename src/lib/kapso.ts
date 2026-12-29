import crypto from "crypto";
import { formatDateEs, formatMxn, getAppBaseUrl } from "@/lib/format";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { appendMessageLog } from "@/lib/repository";
import type { MessageLog, MessageTemplate } from "@/lib/types";

export interface KapsoTemplatePayload {
  memberId: string | null;
  memberName: string;
  toPhoneE164: string;
  template: MessageTemplate;
  variables?: {
    planName?: string;
    amountMxn?: number;
    folios?: string[];
    monthLabel?: string;
    raffleTitle?: string;
    closesAt?: string;
    winnerName?: string;
    winnerFolioCode?: string;
    prizeAwarded?: string;
    referralCode?: string;
    customText?: string;
  };
  respectShabbatGuard?: boolean;
}

const META_TEMPLATE_NAMES: Record<MessageTemplate, string> = {
  welcome: "bienvenida_socio_or_israel",
  monthly_folios: "folios_mensuales_asignados",
  payment_failed: "recuperacion_pago_rechazado",
  raffle_reminder: "recordatorio_cierre_rifa_48h",
  winner_announcement: "anuncio_ganador_mes",
  assistant_reply: "respuesta_asistente",
  committee_handoff: "alerta_comite_or_israel",
};

export function renderKapsoMessageText(payload: KapsoTemplatePayload): {
  title: string;
  body: string;
} {
  const v = payload.variables ?? {};
  const portalUrl = `${getAppBaseUrl()}/mi-cuenta`;

  switch (payload.template) {
    case "welcome":
      return {
        title: "Bienvenida Club de Socios Or Israel",
        body: `¡Shalom ${payload.memberName}! Gracias por unirte como ${v.planName ?? "Socio"} (${formatMxn(v.amountMxn ?? 500)}/mes) en Or Israel México. Tu código de referidos para ganar folios extra es ${v.referralCode ?? "ORISRAEL"}. Consulta tu cuenta aquí: ${portalUrl}`,
      };
    case "monthly_folios":
      return {
        title: `Folios confirmados (${v.monthLabel ?? "Mes actual"})`,
        body: `¡Hola ${payload.memberName}! Tu aportación de ${v.planName ?? "Socio"} quedó confirmada. Tus folios para ${v.raffleTitle ?? "la Rifa del Mes"} son: ${(v.folios ?? []).join(", ")}. Mucho éxito y gracias por sostener Or Israel en Tecamachalco.`,
      };
    case "payment_failed":
      return {
        title: "Recuperación de aportación mensual",
        body: `Hola ${payload.memberName}, intentamos procesar tu aportación mensual de ${v.planName ?? "Socio"} (${formatMxn(v.amountMxn ?? 500)} MXN) en Or Israel pero tu banco rechazó el cargo. Actualiza tu tarjeta antes del ${v.closesAt ? formatDateEs(v.closesAt) : "cierre del mes"} para conservar tus folios activos: ${portalUrl}`,
      };
    case "raffle_reminder":
      return {
        title: `Recordatorio de sorteo · ${v.monthLabel ?? "Este mes"}`,
        body: `¡Shalom ${payload.memberName}! Falta poco para el cierre de ${v.raffleTitle ?? "la Rifa del Mes"} (${v.closesAt ? formatDateEs(v.closesAt) : "próximamente"}). Revisa tus folios activos e invita a un amigo para ganar un folio extra en ${portalUrl}`,
      };
    case "winner_announcement":
      return {
        title: `¡Ganador de ${v.monthLabel ?? "la Rifa del Mes"}!`,
        body: `¡Mazal Tov! El folio ganador de ${v.raffleTitle ?? "la Rifa del Mes"} en Or Israel México es ${v.winnerFolioCode ?? "#OI-0000"} (${v.winnerName ?? "Socio ganador"}) con el premio: ${v.prizeAwarded ?? "Premio mensual"}. Gracias a todos los socios por sostener nuestro shul.`,
      };
    case "committee_handoff":
      return {
        title: "Escalación al Comité Or Israel",
        body:
          v.customText ??
          `Nuevo aviso para el comité sobre ${payload.memberName} (${payload.toPhoneE164}).`,
      };
    case "assistant_reply":
    default:
      return {
        title: "Respuesta Asistente WhatsApp (Grok)",
        body: v.customText ?? "Gracias por escribir a Or Israel México.",
      };
  }
}

export function verifyKapsoWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.KAPSO_WEBHOOK_SECRET;
  if (!secret) {
    // En modo sandbox sin secreto configurado se permite la prueba local
    return true;
  }
  if (!signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const provided = signatureHeader.replace(/^sha256=/i, "").trim();
  if (provided.length !== expected.length) return false;

  return crypto.timingSafeEqual(
    Buffer.from(provided, "utf8"),
    Buffer.from(expected, "utf8")
  );
}

export async function sendKapsoWhatsApp(
  payload: KapsoTemplatePayload
): Promise<{
  mode: "live" | "sandbox" | "queued_shabbat";
  log: MessageLog;
  error?: string;
}> {
  const { title, body } = renderKapsoMessageText(payload);

  if (payload.respectShabbatGuard) {
    const shabbat = checkShabbatGuard();
    if (shabbat.isShabbatWindow) {
      const log = await appendMessageLog({
        memberId: payload.memberId,
        memberName: payload.memberName,
        channel: "whatsapp",
        template: payload.template,
        recipient: payload.toPhoneE164,
        subjectOrTitle: title,
        preview: body,
        status: "queued_shabbat",
        providerMessageId: null,
        metadata: {
          metaTemplate: META_TEMPLATE_NAMES[payload.template],
          reason: shabbat.reason,
        },
      });
      return { mode: "queued_shabbat", log };
    }
  }

  const apiKey = process.env.KAPSO_API_KEY;
  const phoneNumberId = process.env.KAPSO_PHONE_NUMBER_ID;
  const apiBase = (
    process.env.KAPSO_API_BASE_URL || "https://api.kapso.ai"
  ).replace(/\/+$/, "");

  if (!apiKey || !phoneNumberId) {
    const log = await appendMessageLog({
      memberId: payload.memberId,
      memberName: payload.memberName,
      channel: "whatsapp",
      template: payload.template,
      recipient: payload.toPhoneE164,
      subjectOrTitle: title,
      preview: body,
      status: "sandbox_logged",
      providerMessageId: `kapso_sandbox_${Date.now()}`,
      metadata: {
        metaTemplate: META_TEMPLATE_NAMES[payload.template],
      },
    });
    return { mode: "sandbox", log };
  }

  try {
    // Si es cobranza y hay workflow configurado en Kapso, disparar workflow API trigger
    const dunningWorkflowId = process.env.KAPSO_DUNNING_WORKFLOW_ID;
    if (payload.template === "payment_failed" && dunningWorkflowId) {
      const wfResponse = await fetch(
        `${apiBase}/platform/v1/workflows/${dunningWorkflowId}/executions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey,
          },
          body: JSON.stringify({
            phone_number: payload.toPhoneE164,
            variables: {
              member_name: payload.memberName,
              plan_name: payload.variables?.planName ?? "Socio",
              amount_mxn: payload.variables?.amountMxn ?? 500,
              portal_url: `${getAppBaseUrl()}/mi-cuenta`,
            },
          }),
        }
      );

      if (wfResponse.ok) {
        const data = (await wfResponse.json().catch(() => ({}))) as {
          id?: string;
        };
        const log = await appendMessageLog({
          memberId: payload.memberId,
          memberName: payload.memberName,
          channel: "whatsapp",
          template: payload.template,
          recipient: payload.toPhoneE164,
          subjectOrTitle: title,
          preview: body,
          status: "sent",
          providerMessageId: data.id ?? `kapso_wf_${Date.now()}`,
          metadata: { workflowId: dunningWorkflowId },
        });
        return { mode: "live", log };
      }
    }

    // Envío estándar vía Kapso Meta WhatsApp Cloud proxy
    const response = await fetch(
      `${apiBase}/meta/whatsapp/v24.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: payload.toPhoneE164.replace(/^\+/, ""),
          type: "text",
          text: {
            preview_url: true,
            body,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      const log = await appendMessageLog({
        memberId: payload.memberId,
        memberName: payload.memberName,
        channel: "whatsapp",
        template: payload.template,
        recipient: payload.toPhoneE164,
        subjectOrTitle: title,
        preview: body,
        status: "failed",
        providerMessageId: null,
        metadata: { httpStatus: response.status, error: errText.slice(0, 300) },
      });
      return { mode: "live", log, error: errText };
    }

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
    };

    const log = await appendMessageLog({
      memberId: payload.memberId,
      memberName: payload.memberName,
      channel: "whatsapp",
      template: payload.template,
      recipient: payload.toPhoneE164,
      subjectOrTitle: title,
      preview: body,
      status: "sent",
      providerMessageId: data.messages?.[0]?.id ?? `kapso_${Date.now()}`,
      metadata: { metaTemplate: META_TEMPLATE_NAMES[payload.template] },
    });
    return { mode: "live", log };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error de red con Kapso";
    const log = await appendMessageLog({
      memberId: payload.memberId,
      memberName: payload.memberName,
      channel: "whatsapp",
      template: payload.template,
      recipient: payload.toPhoneE164,
      subjectOrTitle: title,
      preview: body,
      status: "failed",
      providerMessageId: null,
      metadata: { error: message },
    });
    return { mode: "live", log, error: message };
  }
}
