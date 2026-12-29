import crypto from "crypto";
import { getAppBaseUrl } from "@/lib/format";
import type { Plan } from "@/lib/types";

export interface MercadoPagoCheckoutResult {
  mode: "live" | "sandbox";
  preapprovalId: string;
  initPoint: string;
  planIdUsed: string | null;
}

/**
 * Crea una suscripción recurrente mensual en Mercado Pago México (/preapproval).
 * Si MERCADOPAGO_ACCESS_TOKEN está configurado llama a la API oficial en MXN.
 * Si falta la llave, devuelve un enlace de checkout sandbox limpio para pruebas locales.
 */
export async function createMercadoPagoSubscription(params: {
  plan: Plan;
  payerEmail: string;
  memberName: string;
  externalReference: string;
}): Promise<MercadoPagoCheckoutResult> {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const appUrl = getAppBaseUrl();
  const backUrl = `${appUrl}/mi-cuenta?checkout=success&ref=${encodeURIComponent(params.externalReference)}`;

  if (!accessToken) {
    const sandboxId = `mp_pre_sandbox_${crypto.randomBytes(4).toString("hex")}`;
    return {
      mode: "sandbox",
      preapprovalId: sandboxId,
      initPoint: `${appUrl}/mi-cuenta?sandbox_preapproval=${sandboxId}&plan=${params.plan.slug}`,
      planIdUsed: params.plan.mpPlanId,
    };
  }

  // Si existe un preapproval_plan_id pre-creado en Mercado Pago México, se puede asociar
  const body: Record<string, unknown> = {
    reason: `Or Israel México — ${params.plan.name} (${params.plan.ticketsPerMonth} folios/mes)`,
    external_reference: params.externalReference,
    payer_email: params.payerEmail,
    back_url: backUrl,
    status: "pending",
    auto_recurring: {
      frequency: 1,
      frequency_type: "months",
      transaction_amount: params.plan.amountMxn,
      currency_id: "MXN",
    },
  };

  if (params.plan.mpPlanId) {
    body.preapproval_plan_id = params.plan.mpPlanId;
  }

  const response = await fetch("https://api.mercadopago.com/preapproval", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      "X-Idempotency-Key": `or-israel-${params.externalReference}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(
      `Error al crear suscripción en Mercado Pago (${response.status}): ${errorText.slice(0, 260)}`
    );
  }

  const data = (await response.json()) as {
    id: string;
    init_point?: string;
    sandbox_init_point?: string;
  };

  return {
    mode: "live",
    preapprovalId: data.id,
    initPoint: data.init_point || data.sandbox_init_point || backUrl,
    planIdUsed: params.plan.mpPlanId,
  };
}

/**
 * Crea un plan maestro recurrente en Mercado Pago México (/preapproval_plan).
 * Útil para sincronizar los 3 niveles (Or, Torá, Kéter) una vez aprobado el KYC vendedor.
 */
export async function createMercadoPagoPreapprovalPlan(plan: Plan): Promise<{
  mode: "live" | "sandbox";
  mpPlanId: string;
  initPoint: string;
}> {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const appUrl = getAppBaseUrl();

  if (!accessToken) {
    const mpPlanId = `mp_plan_sandbox_${plan.slug}`;
    return {
      mode: "sandbox",
      mpPlanId,
      initPoint: `${appUrl}/#planes`,
    };
  }

  const response = await fetch("https://api.mercadopago.com/preapproval_plan", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      reason: `Club de Socios Or Israel México — ${plan.name}`,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: plan.amountMxn,
        currency_id: "MXN",
      },
      payment_methods_allowed: {
        payment_types: [
          { id: "credit_card" },
          { id: "debit_card" },
          { id: "account_money" },
        ],
      },
      back_url: `${appUrl}/mi-cuenta`,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => response.statusText);
    throw new Error(
      `Mercado Pago /preapproval_plan falló (${response.status}): ${errText.slice(0, 260)}`
    );
  }

  const data = (await response.json()) as { id: string; init_point: string };
  return {
    mode: "live",
    mpPlanId: data.id,
    initPoint: data.init_point,
  };
}

/**
 * Verifica el encabezado x-signature de webhooks de Mercado Pago (HMAC-SHA256).
 * Formato esperado: "ts=1700000000,v1=abcdef..."
 */
export function verifyMercadoPagoSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) {
    // En modo sandbox sin secreto configurado se permite el flujo de prueba
    return true;
  }
  if (!params.xSignature || !params.dataId) return false;

  const parts = Object.fromEntries(
    params.xSignature.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${params.dataId};request-id:${params.xRequestId ?? ""};ts:${ts};`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(manifest)
    .digest("hex");

  if (v1.length !== expected.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(v1, "utf8"),
    Buffer.from(expected, "utf8")
  );
}

/**
 * Consulta el estado real de un pago o preapproval en Mercado Pago cuando existe token real.
 */
export async function fetchMercadoPagoPaymentStatus(
  mpPaymentId: string
): Promise<{ status: "approved" | "rejected" | "pending"; amountMxn?: number; externalReference?: string } | null> {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) return null;

  const response = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpPaymentId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!response.ok) return null;

  const data = (await response.json()) as {
    status?: string;
    transaction_amount?: number;
    external_reference?: string;
  };

  const status =
    data.status === "approved"
      ? "approved"
      : data.status === "rejected" || data.status === "cancelled"
        ? "rejected"
        : "pending";

  return {
    status,
    amountMxn: data.transaction_amount,
    externalReference: data.external_reference,
  };
}
