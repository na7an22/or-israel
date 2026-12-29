import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminAuth } from "@/lib/auth";
import {
  buildMonthlyFoliosEmail,
  buildPaymentFailedEmail,
  buildRaffleResultsEmail,
} from "@/lib/email-templates";
import { sendKapsoWhatsApp } from "@/lib/kapso";
import { getReminderTargets } from "@/lib/repository";
import { sendTransactionalEmail } from "@/lib/resend";

const remindersSchema = z.object({
  template: z.enum([
    "raffle_reminder",
    "payment_failed",
    "monthly_folios",
    "winner_announcement",
  ]),
  audience: z.enum(["all_active", "past_due", "all_members"]),
  channels: z
    .object({
      whatsapp: z.boolean(),
      email: z.boolean(),
    })
    .refine((c) => c.whatsapp || c.email, {
      message: "Selecciona al menos un canal (WhatsApp o correo)",
    }),
  respectShabbatGuard: z.boolean().default(true),
});

export async function POST(request: Request) {
  const authError = await requireAdminAuth();
  if (authError) return authError;

  try {
    const body = await request.json();
    const parsed = remindersSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Configuración de recordatorio inválida",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { template, audience, channels, respectShabbatGuard } = parsed.data;
    const { activeRaffle, targets } = await getReminderTargets(audience);

    const summary = {
      targetedMembers: targets.length,
      whatsappSent: 0,
      emailSent: 0,
      queuedShabbat: 0,
    };

    for (const { member, plan, memberFolios } of targets) {
      if (channels.whatsapp && member.notifyWhatsapp) {
        const wa = await sendKapsoWhatsApp({
          memberId: member.id,
          memberName: member.fullName,
          toPhoneE164: member.phoneE164,
          template,
          variables: {
            planName: plan.name,
            amountMxn: plan.amountMxn,
            folios: memberFolios.length > 0 ? memberFolios : ["#OI-PENDIENTE"],
            monthLabel: activeRaffle.monthLabel,
            raffleTitle: activeRaffle.title,
            closesAt: activeRaffle.closesAt,
            winnerName: activeRaffle.winnerMemberName ?? "Por anunciar",
            winnerFolioCode: activeRaffle.winnerFolioCode ?? "#OI-0000",
            prizeAwarded: activeRaffle.standardPrize,
          },
          respectShabbatGuard,
        });
        if (wa.mode === "queued_shabbat") summary.queuedShabbat += 1;
        else summary.whatsappSent += 1;
      }

      if (channels.email && member.notifyEmail) {
        let emailContent: { subject: string; html: string; preview: string };

        if (template === "payment_failed") {
          emailContent = buildPaymentFailedEmail({
            memberName: member.fullName,
            planName: plan.name,
            amountMxn: plan.amountMxn,
            closesAt: activeRaffle.closesAt,
          });
        } else if (template === "winner_announcement") {
          emailContent = buildRaffleResultsEmail({
            memberName: member.fullName,
            monthLabel: activeRaffle.monthLabel,
            raffleTitle: activeRaffle.title,
            winnerName: activeRaffle.winnerMemberName ?? "Próximamente",
            winnerFolioCode: activeRaffle.winnerFolioCode ?? "#OI-0000",
            prizeAwarded: activeRaffle.winnerGotPremiumUpgrade
              ? activeRaffle.premiumPrize
              : activeRaffle.standardPrize,
            drawHash: activeRaffle.drawHash ?? "PENDIENTE-SORTEO",
            impactSummary: activeRaffle.impactSummary,
          });
        } else {
          emailContent = buildMonthlyFoliosEmail({
            memberName: member.fullName,
            planName: plan.name,
            amountMxn: plan.amountMxn,
            monthLabel: activeRaffle.monthLabel,
            raffleTitle: activeRaffle.title,
            closesAt: activeRaffle.closesAt,
            folios:
              memberFolios.length > 0 ? memberFolios : ["Pendiente de cobro"],
            isPremium: plan.isPremium,
          });
        }

        const em = await sendTransactionalEmail({
          memberId: member.id,
          memberName: member.fullName,
          to: member.email,
          subject: emailContent.subject,
          html: emailContent.html,
          preview: emailContent.preview,
          template,
          respectShabbatGuard,
        });
        if (em.mode === "queued_shabbat") summary.queuedShabbat += 1;
        else summary.emailSent += 1;
      }
    }

    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error disparando recordatorios";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
