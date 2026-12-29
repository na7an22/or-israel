import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  buildMonthlyFoliosEmail,
  buildPaymentFailedEmail,
  buildWelcomeEmail,
} from "@/lib/email-templates";
import { sendKapsoWhatsApp } from "@/lib/kapso";
import {
  fetchMercadoPagoPaymentStatus,
  verifyMercadoPagoSignature,
} from "@/lib/mercadopago";
import {
  recordApprovedPaymentAndIssueTickets,
  recordRejectedPayment,
  recordWebhookIdempotency,
} from "@/lib/repository";
import { sendTransactionalEmail } from "@/lib/resend";

export async function GET() {
  return NextResponse.json({
    ok: true,
    provider: "mercadopago",
    configured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
  });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const payload = rawBody ? JSON.parse(rawBody) : {};

    const url = new URL(request.url);
    const dataId =
      payload?.data?.id?.toString() ||
      url.searchParams.get("data.id") ||
      payload?.id?.toString() ||
      null;

    const validSig = verifyMercadoPagoSignature({
      xSignature: request.headers.get("x-signature"),
      xRequestId: request.headers.get("x-request-id"),
      dataId,
    });

    if (!validSig) {
      return NextResponse.json(
        { error: "Firma x-signature de Mercado Pago inválida" },
        { status: 401 }
      );
    }

    const eventType = String(
      payload?.type || payload?.topic || "subscription_authorized_payment"
    );
    const externalEventId = String(
      payload?.id ||
        payload?.event_id ||
        `mp_evt_${dataId ?? crypto.randomBytes(4).toString("hex")}_${payload?.action ?? "updated"}`
    );

    const { alreadyProcessed } = await recordWebhookIdempotency({
      provider: "mercadopago",
      externalEventId,
      eventType,
      rawPayload: rawBody || "{}",
    });

    if (alreadyProcessed) {
      return NextResponse.json({
        ok: true,
        idempotent: true,
        message:
          "Evento ya procesado anteriormente; sin emisión duplicada de folios.",
      });
    }

    // Determinar estado real: si existe token real de MP y paymentId real, consultar API MP
    const subscriptionId = String(
      payload?.subscription_id ||
        payload?.preapproval_id ||
        payload?.data?.subscription_id ||
        payload?.data?.preapproval_id ||
        ""
    );

    const mpPaymentId = String(
      payload?.payment_id ||
        payload?.data?.id ||
        `mp_pay_${crypto.randomBytes(4).toString("hex")}`
    );

    let paymentStatus: "approved" | "rejected" | "pending" =
      payload?.status === "rejected" || payload?.action === "payment.rejected"
        ? "rejected"
        : payload?.status === "pending"
          ? "pending"
          : "approved";

    let amountMxn: number | undefined =
      typeof payload?.amount_mxn === "number" ? payload.amount_mxn : undefined;

    if (
      process.env.MERCADOPAGO_ACCESS_TOKEN &&
      dataId &&
      !payload?.sandbox_simulated
    ) {
      const remotePayment = await fetchMercadoPagoPaymentStatus(dataId);
      if (remotePayment) {
        paymentStatus = remotePayment.status;
        amountMxn = remotePayment.amountMxn ?? amountMxn;
      }
    }

    if (!subscriptionId) {
      return NextResponse.json({
        ok: true,
        ignored: true,
        reason:
          "Evento recibido sin subscription_id / preapproval_id local asociado.",
      });
    }

    if (paymentStatus === "rejected") {
      const { payment, member, plan, raffle: activeRaffle } =
        await recordRejectedPayment({
          subscriptionId,
          mpPaymentId,
          failureReason: payload?.failure_reason,
        });

      const notifications: string[] = [];
      if (member.notifyWhatsapp) {
        await sendKapsoWhatsApp({
          memberId: member.id,
          memberName: member.fullName,
          toPhoneE164: member.phoneE164,
          template: "payment_failed",
          variables: {
            planName: plan.name,
            amountMxn: plan.amountMxn,
            closesAt: activeRaffle.closesAt,
          },
          respectShabbatGuard: true,
        });
        notifications.push("whatsapp_dunning");
      }
      if (member.notifyEmail) {
        const email = buildPaymentFailedEmail({
          memberName: member.fullName,
          planName: plan.name,
          amountMxn: plan.amountMxn,
          closesAt: activeRaffle.closesAt,
        });
        await sendTransactionalEmail({
          memberId: member.id,
          memberName: member.fullName,
          to: member.email,
          subject: email.subject,
          html: email.html,
          preview: email.preview,
          template: "payment_failed",
          respectShabbatGuard: true,
        });
        notifications.push("email_dunning");
      }

      return NextResponse.json({
        ok: true,
        status: "rejected",
        paymentId: payment.id,
        memberId: member.id,
        notifications,
      });
    }

    if (paymentStatus === "pending") {
      return NextResponse.json({
        ok: true,
        status: "pending",
        message:
          "Pago en proceso; los folios se emiten al confirmarse como approved.",
      });
    }

    // Pago APPROVED: emitir folios automáticos + bonos de referido + disparar Kapso & Resend
    const result = await recordApprovedPaymentAndIssueTickets({
      subscriptionId,
      mpPaymentId,
      amountMxn,
    });

    const folioCodes = result.tickets.map((t) => t.folioCode);

    if (result.member.notifyWhatsapp) {
      if (result.isFirstPayment) {
        await sendKapsoWhatsApp({
          memberId: result.member.id,
          memberName: result.member.fullName,
          toPhoneE164: result.member.phoneE164,
          template: "welcome",
          variables: {
            planName: result.plan.name,
            amountMxn: result.plan.amountMxn,
            referralCode: result.member.referralCode,
          },
          respectShabbatGuard: false,
        });
      }
      await sendKapsoWhatsApp({
        memberId: result.member.id,
        memberName: result.member.fullName,
        toPhoneE164: result.member.phoneE164,
        template: "monthly_folios",
        variables: {
          planName: result.plan.name,
          monthLabel: result.raffle.monthLabel,
          raffleTitle: result.raffle.title,
          folios: folioCodes,
        },
        respectShabbatGuard: false,
      });
    }

    if (result.member.notifyEmail) {
      if (result.isFirstPayment) {
        const welcome = buildWelcomeEmail({
          memberName: result.member.fullName,
          planName: result.plan.name,
          amountMxn: result.plan.amountMxn,
          ticketsPerMonth: result.plan.ticketsPerMonth,
          referralCode: result.member.referralCode,
        });
        await sendTransactionalEmail({
          memberId: result.member.id,
          memberName: result.member.fullName,
          to: result.member.email,
          subject: welcome.subject,
          html: welcome.html,
          preview: welcome.preview,
          template: "welcome",
          respectShabbatGuard: false,
        });
      }

      const receipt = buildMonthlyFoliosEmail({
        memberName: result.member.fullName,
        planName: result.plan.name,
        amountMxn: result.payment.amountMxn,
        monthLabel: result.raffle.monthLabel,
        raffleTitle: result.raffle.title,
        closesAt: result.raffle.closesAt,
        folios: folioCodes,
        isPremium: result.plan.isPremium,
      });
      await sendTransactionalEmail({
        memberId: result.member.id,
        memberName: result.member.fullName,
        to: result.member.email,
        subject: receipt.subject,
        html: receipt.html,
        preview: receipt.preview,
        template: "monthly_folios",
        respectShabbatGuard: false,
      });
    }

    // Notificar a quien refirió si ganó bono de referido
    for (const bonus of result.referralBonusTickets) {
      if (bonus.member.notifyWhatsapp) {
        await sendKapsoWhatsApp({
          memberId: bonus.member.id,
          memberName: bonus.member.fullName,
          toPhoneE164: bonus.member.phoneE164,
          template: "monthly_folios",
          variables: {
            planName: "Bono por Referido",
            monthLabel: result.raffle.monthLabel,
            raffleTitle: result.raffle.title,
            folios: [bonus.ticket.folioCode],
          },
          respectShabbatGuard: true,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      status: "approved",
      paymentId: result.payment.id,
      memberId: result.member.id,
      foliosIssued: folioCodes,
      referralBonuses: result.referralBonusTickets.map((b) => ({
        memberName: b.member.fullName,
        folio: b.ticket.folioCode,
      })),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error procesando webhook de Mercado Pago";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
