import OpenAI from "openai";
import type { ChatCompletionTool } from "openai/resources/chat/completions";
import {
  formatDateEs,
  formatMxn,
  getAppBaseUrl,
  normalizeMexicanPhone,
} from "@/lib/format";
import { createMercadoPagoSubscription } from "@/lib/mercadopago";
import { sendTransactionalEmail } from "@/lib/resend";
import {
  appendMessageLog,
  createOrUpdateMemberWithSubscription,
  findMemberByQuery,
  getActiveRaffle,
  getPlanBySlug,
  getStore,
} from "@/lib/store";
import type { PlanSlug } from "@/lib/types";

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantToolTrace {
  tool: string;
  args: Record<string, unknown>;
  resultSummary: string;
}

export interface AssistantResponse {
  reply: string;
  mode: "live" | "sandbox";
  model: string;
  toolCalls: AssistantToolTrace[];
  suggestedActions: string[];
}

const SYSTEM_PROMPT = `Eres el asistente oficial de Or Israel México (shul ubicado en Tecamachalco, Estado de México) para su Club de Socios y Rifas Mensuales.

Reglas de estilo y seguridad:
- Responde siempre en español natural de México, con trato cálido, respetuoso y comunitario (puedes saludar con "Shalom").
- Explica con claridad que las aportaciones mensuales sostienen las tefilot diarias, los desayunos después de Shajarit, las clases de Torá, el Irgún infantil y las seudot de Shabat en Or Israel Tecamachalco.
- NUNCA inventes números de folio, montos de pago, fechas de cobro ni resultados de sorteos. Usa SIEMPRE las herramientas disponibles para consultar datos reales.
- Si alguien pregunta por patrocinios de premios, descuentos comunitarios, reembolsos, reclamos o temas halájicos/rabínicos, usa create_committee_handoff para escalar al comité de Or Israel.
- Mantén respuestas concisas y bien estructuradas (viñetas cortas cuando ayude).`;

const GROK_TOOLS: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "get_plans_and_active_raffle",
      description:
        "Obtiene los 3 planes de suscripción mensual (Socio Or, Socio Torá, Socio Kéter Premium), la rifa activa del mes con su premio estándar, upgrade Premium y fecha de cierre.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_member_tickets",
      description:
        "Consulta el estado de suscripción, folios del mes actual y código de referidos de un socio usando su correo, teléfono o BSUID de WhatsApp.",
      parameters: {
        type: "object",
        properties: {
          identifier: {
            type: "string",
            description:
              "Correo electrónico, número telefónico, código de referido o BSUID del socio.",
          },
        },
        required: ["identifier"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_subscription_checkout_link",
      description:
        "Genera un enlace directo de suscripción recurrente de Mercado Pago México para el plan elegido.",
      parameters: {
        type: "object",
        properties: {
          plan_slug: {
            type: "string",
            enum: ["or", "tora", "keter"],
            description: "Nivel de suscripción deseado: or ($500), tora ($1000) o keter ($2000).",
          },
          full_name: {
            type: "string",
            description: "Nombre del socio interesado (opcional).",
          },
          email: {
            type: "string",
            description: "Correo del socio interesado (opcional).",
          },
          phone: {
            type: "string",
            description: "Teléfono WhatsApp del socio (opcional).",
          },
        },
        required: ["plan_slug"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_committee_handoff",
      description:
        "Registra una solicitud para atención humana del comité de Or Israel (patrocinios, comercios aliados, reembolsos o consultas especiales).",
      parameters: {
        type: "object",
        properties: {
          topic: {
            type: "string",
            description: "Categoría: sponsor_inquiry, refund, rabbinic, general",
          },
          contact: {
            type: "string",
            description: "Nombre, correo o teléfono de quien solicita atención.",
          },
          summary: {
            type: "string",
            description: "Resumen breve del mensaje del usuario.",
          },
        },
        required: ["topic", "summary"],
      },
    },
  },
];

async function executeTool(
  toolName: string,
  rawArgs: Record<string, unknown>
): Promise<{ payload: unknown; summary: string }> {
  const store = getStore();

  if (toolName === "get_plans_and_active_raffle") {
    const raffle = getActiveRaffle();
    const payload = {
      shul: "Or Israel México (Tecamachalco)",
      activeRaffle: {
        month: raffle.monthLabel,
        title: raffle.title,
        standardPrize: raffle.standardPrize,
        premiumUpgrade: raffle.premiumPrize,
        closesAt: formatDateEs(raffle.closesAt),
        sponsor: raffle.sponsorName,
      },
      plans: store.plans.map((p) => ({
        slug: p.slug,
        name: p.name,
        amountMxn: p.amountMxn,
        ticketsPerMonth: p.ticketsPerMonth,
        isPremium: p.isPremium,
        prizeLevel: p.prizeLevel,
      })),
    };
    return {
      payload,
      summary: `Rifa ${raffle.monthLabel} (${raffle.standardPrize}) + 3 planes`,
    };
  }

  if (toolName === "lookup_member_tickets") {
    const identifier = String(rawArgs.identifier || "").trim();
    const member = findMemberByQuery(identifier);
    const raffle = getActiveRaffle();

    if (!member) {
      return {
        payload: {
          found: false,
          message:
            "No encontré un socio con ese dato. Prueba con el correo o teléfono registrado (en demo puedes probar con david.levy@ejemplo.mx, isaac.smeke@ejemplo.mx o miriam.mizrahi@ejemplo.mx).",
        },
        summary: `Sin coincidencia para "${identifier}"`,
      };
    }

    const sub = store.subscriptions.find((s) => s.memberId === member.id);
    const plan = sub ? getPlanBySlug(sub.planSlug) : null;
    const currentTickets = store.tickets.filter(
      (t) => t.memberId === member.id && t.raffleId === raffle.id
    );

    const payload = {
      found: true,
      memberName: member.fullName,
      email: member.email,
      plan: plan?.name ?? "Sin plan",
      subscriptionStatus: sub?.status ?? "none",
      raffleMonth: raffle.monthLabel,
      closesAt: formatDateEs(raffle.closesAt),
      activeFolios: currentTickets.map((t) => ({
        folio: t.folioCode,
        source: t.source,
        premiumEligible: t.isPremiumEligible,
      })),
      referralCode: member.referralCode,
      portalUrl: `${getAppBaseUrl()}/mi-cuenta?memberId=${member.id}`,
    };

    return {
      payload,
      summary: `${member.fullName} (${plan?.name ?? "—"}): ${currentTickets.length} folio(s) activos`,
    };
  }

  if (toolName === "create_subscription_checkout_link") {
    const slug = (rawArgs.plan_slug as PlanSlug) || "tora";
    const plan = getPlanBySlug(slug);
    const fullName = String(rawArgs.full_name || "Nuevo Socio Or Israel");
    const email = String(rawArgs.email || `socio.${Date.now()}@ejemplo.mx`);
    const phone = normalizeMexicanPhone(String(rawArgs.phone || "+525500000000"));

    const checkout = await createMercadoPagoSubscription({
      plan,
      payerEmail: email,
      memberName: fullName,
      externalReference: `chat-${slug}-${Date.now()}`,
    });

    if (rawArgs.email) {
      createOrUpdateMemberWithSubscription({
        fullName,
        email,
        phoneE164: phone,
        planSlug: slug,
        mpPreapprovalId: checkout.preapprovalId,
        mpInitPoint: checkout.initPoint,
        status: "pending",
      });
    }

    const payload = {
      plan: plan.name,
      amountMxn: plan.amountMxn,
      ticketsPerMonth: plan.ticketsPerMonth,
      checkoutMode: checkout.mode,
      checkoutUrl: `${getAppBaseUrl()}/?plan=${plan.slug}#planes`,
      mercadoPagoInitPoint: checkout.initPoint,
    };

    return {
      payload,
      summary: `Enlace generado para ${plan.name} (${formatMxn(plan.amountMxn)}/mes)`,
    };
  }

  if (toolName === "create_committee_handoff") {
    const topic = String(rawArgs.topic || "general");
    const contact = String(rawArgs.contact || "Visitante web/WhatsApp");
    const summary = String(rawArgs.summary || "Solicitud de atención personalizada");
    const ticketId = `COM-${Math.floor(100 + Math.random() * 899)}`;

    appendMessageLog({
      memberId: null,
      memberName: contact,
      channel: "whatsapp",
      template: "committee_handoff",
      recipient: process.env.COMMITTEE_ALERT_EMAIL || "comite@orisrael.mx",
      subjectOrTitle: `Handoff ${ticketId} (${topic})`,
      preview: summary,
      status: "sandbox_logged",
      providerMessageId: ticketId,
      metadata: { topic, contact },
    });

    await sendTransactionalEmail({
      memberId: null,
      memberName: "Comité Or Israel",
      to: process.env.COMMITTEE_ALERT_EMAIL || "comite@orisrael.mx",
      subject: `[${ticketId}] Solicitud comunitaria: ${topic}`,
      html: `<p><strong>Contacto:</strong> ${contact}</p><p><strong>Tema:</strong> ${topic}</p><p><strong>Resumen:</strong> ${summary}</p>`,
      preview: summary,
      template: "committee_handoff",
      respectShabbatGuard: false,
    });

    return {
      payload: {
        ticketId,
        assignedTo: "Comité Or Israel México (Tecamachalco)",
        status: "notified",
      },
      summary: `Ticket ${ticketId} asignado al comité (${topic})`,
    };
  }

  return {
    payload: { error: `Herramienta no reconocida: ${toolName}` },
    summary: `Tool desconocida: ${toolName}`,
  };
}

/**
 * Fallback local inteligente cuando XAI_API_KEY no está configurada:
 * ejecuta las mismas herramientas reales contra el store para demostrar el flujo end-to-end.
 */
async function runSandboxAssistant(
  messages: AssistantMessage[],
  memberIdentifier?: string
): Promise<AssistantResponse> {
  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const lower = lastUserMsg.toLowerCase();
  const toolCalls: AssistantToolTrace[] = [];

  // 1. Consulta de patrocinio / reembolso / comité
  if (
    lower.includes("patrocin") ||
    lower.includes("restaurante") ||
    lower.includes("negocio") ||
    lower.includes("descuento") ||
    lower.includes("comercio") ||
    lower.includes("reembolso") ||
    lower.includes("rabino")
  ) {
    const res = await executeTool("create_committee_handoff", {
      topic: lower.includes("reembolso") ? "refund" : "sponsor_inquiry",
      contact: memberIdentifier || "Contacto desde chat",
      summary: lastUserMsg,
    });
    const data = res.payload as { ticketId: string };
    toolCalls.push({
      tool: "create_committee_handoff",
      args: {
        topic: lower.includes("reembolso") ? "refund" : "sponsor_inquiry",
        summary: lastUserMsg.slice(0, 80),
      },
      resultSummary: res.summary,
    });

    return {
      reply: `¡Muchas gracias por comunicarte con Or Israel México! Ya registré tu mensaje con el folio de seguimiento **${data.ticketId}** y notifiqué directamente al comité en Tecamachalco para que se pongan en contacto contigo a la brevedad.\n\nSi gustas, déjanos tu nombre y teléfono WhatsApp para dar seguimiento hoy mismo.`,
      mode: "sandbox",
      model: "grok-sandbox-fallback",
      toolCalls,
      suggestedActions: [
        "Ver planes y rifa actual",
        "Consultar mis folios",
        "¿Cómo funciona el sorteo?",
      ],
    };
  }

  // 2. Consulta de folios / cuenta / estado de pago
  if (
    lower.includes("folio") ||
    lower.includes("boleto") ||
    lower.includes("mi cuenta") ||
    lower.includes("mis numero") ||
    lower.includes("mis número") ||
    lower.includes("david") ||
    lower.includes("miriam") ||
    lower.includes("isaac") ||
    lower.includes("@")
  ) {
    const emailMatch = lastUserMsg.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
    let identifier = emailMatch?.[0] || memberIdentifier || "";
    if (!identifier) {
      if (lower.includes("miriam")) identifier = "miriam.mizrahi@ejemplo.mx";
      else if (lower.includes("isaac")) identifier = "isaac.smeke@ejemplo.mx";
      else identifier = "david.levy@ejemplo.mx";
    }

    const res = await executeTool("lookup_member_tickets", { identifier });
    toolCalls.push({
      tool: "lookup_member_tickets",
      args: { identifier },
      resultSummary: res.summary,
    });

    const data = res.payload as {
      found: boolean;
      message?: string;
      memberName?: string;
      plan?: string;
      subscriptionStatus?: string;
      raffleMonth?: string;
      closesAt?: string;
      activeFolios?: Array<{ folio: string; source: string }>;
      referralCode?: string;
      portalUrl?: string;
    };

    if (!data.found) {
      return {
        reply:
          data.message ||
          "No encontré folios con ese dato. Compárteme tu correo o WhatsApp registrado para revisarlo de inmediato.",
        mode: "sandbox",
        model: "grok-sandbox-fallback",
        toolCalls,
        suggestedActions: ["Consultar folios de David Levy", "Ver planes y rifa actual"],
      };
    }

    if (data.subscriptionStatus === "past_due") {
      return {
        reply: `Hola **${data.memberName}**! Revisé tu suscripción **${data.plan}** y aparece con un **cargo rechazado** este mes.\n\nPor ahora tienes 0 folios activos para **${data.raffleMonth}**, pero puedes actualizar tu tarjeta antes del **${data.closesAt}** en tu portal para activar tus folios al instante:\n${data.portalUrl}`,
        mode: "sandbox",
        model: "grok-sandbox-fallback",
        toolCalls,
        suggestedActions: ["Ver planes y rifa actual", "Quiero subir a Socio Kéter"],
      };
    }

    const folioList = (data.activeFolios ?? [])
      .map(
        (f) =>
          `- **${f.folio}**${f.source === "referral_bonus" ? " (bono por referido)" : ""}`
      )
      .join("\n");

    return {
      reply: `¡Shalom **${data.memberName}**! Tu suscripción **${data.plan}** está **activa** para la rifa de **${data.raffleMonth}** (cierra el ${data.closesAt}).\n\nTus **${data.activeFolios?.length ?? 0} folios confirmados** son:\n${folioList}\n\nRecuerda que puedes ganar un folio extra compartiendo tu código **${data.referralCode}**. ¡Mucho éxito y gracias por apoyar a Or Israel!`,
      mode: "sandbox",
      model: "grok-sandbox-fallback",
      toolCalls,
      suggestedActions: [
        "Ver planes y rifa actual",
        "Quiero suscribirme a Kéter Premium",
        "¿Qué apoya mi aportación?",
      ],
    };
  }

  // 3. Solicitud de enlace de suscripción directo
  if (
    lower.includes("suscrib") ||
    lower.includes("inscrib") ||
    lower.includes("link") ||
    lower.includes("enlace") ||
    lower.includes("keter") ||
    lower.includes("kéter") ||
    lower.includes("socio or") ||
    lower.includes("socio tora") ||
    lower.includes("socio torá")
  ) {
    const slug: PlanSlug =
      lower.includes("keter") || lower.includes("kéter") || lower.includes("2000") || lower.includes("2,000")
        ? "keter"
        : lower.includes("500") || lower.includes("socio or")
          ? "or"
          : "tora";

    const res = await executeTool("create_subscription_checkout_link", {
      plan_slug: slug,
    });
    toolCalls.push({
      tool: "create_subscription_checkout_link",
      args: { plan_slug: slug },
      resultSummary: res.summary,
    });

    const data = res.payload as {
      plan: string;
      amountMxn: number;
      ticketsPerMonth: number;
      checkoutUrl: string;
    };

    return {
      reply: `¡Excelente elección! Con **${data.plan}** aportas **${formatMxn(data.amountMxn)}/mes** y recibes **${data.ticketsPerMonth} folios automáticos** cada mes en la Rifa de Or Israel México${slug === "keter" ? " más el **Upgrade de Premio Premium**" : ""}.\n\nPuedes completar tu suscripción segura con Mercado Pago directamente aquí:\n${data.checkoutUrl}\n\nEn cuanto se aprueba tu primer cargo, tus folios llegan automáticamente por WhatsApp y correo.`,
      mode: "sandbox",
      model: "grok-sandbox-fallback",
      toolCalls,
      suggestedActions: [
        "Consultar mis folios",
        "Ver todos los planes",
        "Quiero patrocinar un premio",
      ],
    };
  }

  // 4. Respuesta general: consultar planes y rifa activa
  const res = await executeTool("get_plans_and_active_raffle", {});
  toolCalls.push({
    tool: "get_plans_and_active_raffle",
    args: {},
    resultSummary: res.summary,
  });

  const data = res.payload as {
    activeRaffle: {
      month: string;
      standardPrize: string;
      premiumUpgrade: string;
      closesAt: string;
    };
    plans: Array<{
      name: string;
      amountMxn: number;
      ticketsPerMonth: number;
      isPremium: boolean;
    }>;
  };

  const planLines = data.plans
    .map(
      (p) =>
        `- **${p.name}** (${formatMxn(p.amountMxn)}/mes): ${p.ticketsPerMonth} ${p.ticketsPerMonth === 1 ? "folio" : "folios"}/mes${p.isPremium ? " + Upgrade Premium" : ""}`
    )
    .join("\n");

  return {
    reply: `¡Shalom! Con tu membresía mensual en **Or Israel México (Tecamachalco)** sostienes las tefilot diarias, desayunos de Shajarit, clases de Torá, el Irgún infantil y las seudot de Shabat.\n\n**Rifa de ${data.activeRaffle.month}** (cierra ${data.activeRaffle.closesAt}):\n- Premio principal: **${data.activeRaffle.standardPrize}**\n- Upgrade Socio Kéter Premium: **${data.activeRaffle.premiumUpgrade}**\n\n**Niveles mensuales:**\n${planLines}\n\n¿Te ayudo a generar tu enlace de suscripción o prefieres consultar tus folios?`,
    mode: "sandbox",
    model: "grok-sandbox-fallback",
    toolCalls,
    suggestedActions: [
      "Quiero suscribirme a Socio Torá",
      "Consultar mis folios",
      "Quiero patrocinar un premio",
    ],
  };
}

export async function runGrokAssistant(params: {
  messages: AssistantMessage[];
  memberIdentifier?: string;
}): Promise<AssistantResponse> {
  const apiKey = process.env.XAI_API_KEY;
  const baseURL = process.env.XAI_BASE_URL || "https://api.x.ai/v1";
  const model = process.env.XAI_MODEL || "grok-4.3";

  if (!apiKey) {
    return runSandboxAssistant(params.messages, params.memberIdentifier);
  }

  try {
    const client = new OpenAI({ apiKey, baseURL });
    const toolCallsTrace: AssistantToolTrace[] = [];

    const contextHint = params.memberIdentifier
      ? `\nContexto del socio actual (si pregunta por sus folios): identificador=${params.memberIdentifier}`
      : "";

    const conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: `${SYSTEM_PROMPT}${contextHint}` },
      ...params.messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    // Hasta 3 rondas de tool calling OpenAI-compatible con xAI Grok
    for (let round = 0; round < 3; round += 1) {
      const completion = await client.chat.completions.create({
        model,
        messages: conversation,
        tools: GROK_TOOLS,
        tool_choice: "auto",
        temperature: 0.3,
      });

      const assistantMsg = completion.choices[0]?.message;
      if (!assistantMsg) break;

      if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
        conversation.push(assistantMsg);

        for (const call of assistantMsg.tool_calls) {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(call.function.arguments || "{}");
          } catch {
            parsedArgs = {};
          }

          const { payload, summary } = await executeTool(
            call.function.name,
            parsedArgs
          );

          toolCallsTrace.push({
            tool: call.function.name,
            args: parsedArgs,
            resultSummary: summary,
          });

          conversation.push({
            role: "tool",
            tool_call_id: call.id,
            content: JSON.stringify(payload),
          });
        }
        continue;
      }

      return {
        reply:
          assistantMsg.content?.trim() ||
          "¡Shalom! ¿En qué puedo ayudarte hoy con el Club de Socios Or Israel?",
        mode: "live",
        model,
        toolCalls: toolCallsTrace,
        suggestedActions: [
          "Ver planes y rifa actual",
          "Consultar mis folios",
          "Quiero suscribirme",
        ],
      };
    }

    return runSandboxAssistant(params.messages, params.memberIdentifier);
  } catch (err) {
    console.error("[Grok API] Falling back to sandbox assistant:", err);
    return runSandboxAssistant(params.messages, params.memberIdentifier);
  }
}
