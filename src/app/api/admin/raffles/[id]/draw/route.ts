import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminAuth } from "@/lib/auth";
import { buildRaffleResultsEmail } from "@/lib/email-templates";
import { sendKapsoWhatsApp } from "@/lib/kapso";
import { executeAuditableDraw, listMembers } from "@/lib/repository";
import { sendTransactionalEmail } from "@/lib/resend";

const drawSchema = z.object({
  seed: z.string().trim().max(120).optional(),
  notifyWinner: z.boolean().default(true),
  broadcastToMembers: z.boolean().default(false),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth();
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => ({}));
    const parsed = drawSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parámetros de sorteo inválidos" },
        { status: 400 }
      );
    }

    const result = await executeAuditableDraw({
      raffleId: id,
      seed: parsed.data.seed,
    });

    const notificationsSent: Array<{
      channel: string;
      recipient: string;
      status: string;
    }> = [];

    if (parsed.data.notifyWinner) {
      if (result.winnerMember.notifyWhatsapp) {
        const wa = await sendKapsoWhatsApp({
          memberId: result.winnerMember.id,
          memberName: result.winnerMember.fullName,
          toPhoneE164: result.winnerMember.phoneE164,
          template: "winner_announcement",
          variables: {
            monthLabel: result.raffle.monthLabel,
            raffleTitle: result.raffle.title,
            winnerName: result.winnerMember.fullName,
            winnerFolioCode: result.winnerTicket.folioCode,
            prizeAwarded: result.prizeAwarded,
          },
          respectShabbatGuard: true,
        });
        notificationsSent.push({
          channel: "whatsapp",
          recipient: result.winnerMember.phoneE164,
          status: wa.log.status,
        });
      }

      if (result.winnerMember.notifyEmail) {
        const email = buildRaffleResultsEmail({
          memberName: result.winnerMember.fullName,
          monthLabel: result.raffle.monthLabel,
          raffleTitle: result.raffle.title,
          winnerName: result.winnerMember.fullName,
          winnerFolioCode: result.winnerTicket.folioCode,
          prizeAwarded: result.prizeAwarded,
          drawHash: result.raffle.drawHash || "",
          impactSummary: result.raffle.impactSummary,
        });
        const em = await sendTransactionalEmail({
          memberId: result.winnerMember.id,
          memberName: result.winnerMember.fullName,
          to: result.winnerMember.email,
          subject: email.subject,
          html: email.html,
          preview: email.preview,
          template: "winner_announcement",
          respectShabbatGuard: true,
        });
        notificationsSent.push({
          channel: "email",
          recipient: result.winnerMember.email,
          status: em.log.status,
        });
      }
    }

    if (parsed.data.broadcastToMembers) {
      const members = await listMembers();
      const others = members.filter(
        (m) => m.id !== result.winnerMember.id && m.notifyEmail
      );
      for (const m of others) {
        const email = buildRaffleResultsEmail({
          memberName: m.fullName,
          monthLabel: result.raffle.monthLabel,
          raffleTitle: result.raffle.title,
          winnerName: result.winnerMember.fullName,
          winnerFolioCode: result.winnerTicket.folioCode,
          prizeAwarded: result.prizeAwarded,
          drawHash: result.raffle.drawHash || "",
          impactSummary: result.raffle.impactSummary,
        });
        const em = await sendTransactionalEmail({
          memberId: m.id,
          memberName: m.fullName,
          to: m.email,
          subject: email.subject,
          html: email.html,
          preview: email.preview,
          template: "winner_announcement",
          respectShabbatGuard: true,
        });
        notificationsSent.push({
          channel: "email",
          recipient: m.email,
          status: em.log.status,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      raffle: result.raffle,
      winner: {
        memberName: result.winnerMember.fullName,
        email: result.winnerMember.email,
        planName: result.winnerPlan.name,
        folioCode: result.winnerTicket.folioCode,
        isPremiumUpgrade: result.winnerTicket.isPremiumEligible,
        prizeAwarded: result.prizeAwarded,
      },
      audit: {
        eligibleCount: result.eligibleCount,
        drawSeed: result.raffle.drawSeed,
        drawHash: result.raffle.drawHash,
        drawnAt: result.raffle.drawnAt,
      },
      notificationsSent,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error ejecutando el sorteo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
