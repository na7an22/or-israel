import { NextResponse } from "next/server";
import { computeMpFee } from "@/lib/format";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import {
  computeRosterHash,
  getActiveRaffle,
  getPlanBySlug,
  getStore,
} from "@/lib/store";
import { getIntegrationStatus } from "@/lib/supabase";

export async function GET() {
  const store = getStore();
  const activeRaffle = getActiveRaffle();

  const membersWithDetails = store.members.map((member) => {
    const sub = store.subscriptions.find((s) => s.memberId === member.id);
    const plan = sub ? getPlanBySlug(sub.planSlug) : null;
    const activeTickets = store.tickets.filter(
      (t) => t.memberId === member.id && t.raffleId === activeRaffle.id
    );
    const latestPayment = store.payments.find((p) => p.memberId === member.id);

    return {
      ...member,
      subscription: sub ?? null,
      planName: plan?.name ?? "Sin plan",
      planSlug: plan?.slug ?? null,
      amountMxn: plan?.amountMxn ?? 0,
      isPremium: Boolean(plan?.isPremium),
      activeFoliosCount: activeTickets.length,
      activeFolios: activeTickets.map((t) => t.folioCode),
      latestPayment: latestPayment ?? null,
    };
  });

  const authorizedSubs = store.subscriptions.filter(
    (s) => s.status === "authorized"
  );
  const pastDueSubs = store.subscriptions.filter(
    (s) => s.status === "past_due"
  );
  const pendingSubs = store.subscriptions.filter((s) => s.status === "pending");

  const mrrGrossMxn = authorizedSubs.reduce((acc, sub) => {
    const plan = getPlanBySlug(sub.planSlug);
    return acc + plan.amountMxn;
  }, 0);

  const estimatedMpFeesMxn = authorizedSubs.reduce((acc, sub) => {
    const plan = getPlanBySlug(sub.planSlug);
    return acc + computeMpFee(plan.amountMxn);
  }, 0);

  const atRiskMrrMxn = pastDueSubs.reduce((acc, sub) => {
    const plan = getPlanBySlug(sub.planSlug);
    return acc + plan.amountMxn;
  }, 0);

  const { eligibleTickets, rosterHash } = computeRosterHash(activeRaffle.id);

  const planBreakdown = store.plans.map((p) => {
    const count = authorizedSubs.filter((s) => s.planSlug === p.slug).length;
    return {
      slug: p.slug,
      name: p.name,
      amountMxn: p.amountMxn,
      activeCount: count,
      mrrMxn: count * p.amountMxn,
    };
  });

  return NextResponse.json({
    ok: true,
    metrics: {
      totalMembers: store.members.length,
      activeMembers: authorizedSubs.length,
      pastDueMembers: pastDueSubs.length,
      pendingMembers: pendingSubs.length,
      mrrGrossMxn,
      estimatedMpFeesMxn: Math.round(estimatedMpFeesMxn),
      estimatedNetToShulMxn: Math.max(
        0,
        Math.round(mrrGrossMxn - estimatedMpFeesMxn)
      ),
      atRiskMrrMxn,
      activeFoliosCount: eligibleTickets.length,
      premiumFoliosCount: eligibleTickets.filter((t) => t.isPremiumEligible)
        .length,
    },
    planBreakdown,
    activeRaffle,
    activeRosterPreview: {
      raffleId: activeRaffle.id,
      eligibleCount: eligibleTickets.length,
      rosterHash,
      sampleFolios: eligibleTickets.slice(0, 12).map((t) => ({
        folioCode: t.folioCode,
        isPremiumEligible: t.isPremiumEligible,
        source: t.source,
      })),
    },
    raffles: store.raffles,
    members: membersWithDetails,
    payments: store.payments.slice(0, 25),
    messageLogs: store.messageLogs.slice(0, 40),
    webhookEventsCount: store.webhookEvents.length,
    integrations: getIntegrationStatus(),
    shabbatGuard: checkShabbatGuard(),
  });
}
