import { NextResponse } from "next/server";
import { getAppBaseUrl } from "@/lib/format";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import {
  findMemberByQuery,
  getActiveRaffle,
  getPlanBySlug,
  getStore,
} from "@/lib/store";

export async function GET(request: Request) {
  const store = getStore();
  const url = new URL(request.url);
  const memberId = url.searchParams.get("memberId");
  const email = url.searchParams.get("email");
  const sandboxPreapproval = url.searchParams.get("sandbox_preapproval");

  let member =
    (memberId ? findMemberByQuery(memberId) : undefined) ||
    (email ? findMemberByQuery(email) : undefined);

  if (!member && sandboxPreapproval) {
    const sub = store.subscriptions.find(
      (s) => s.mpPreapprovalId === sandboxPreapproval
    );
    if (sub) {
      member = store.members.find((m) => m.id === sub.memberId);
    }
  }

  if (!member) {
    member = store.members[0];
  }

  const activeRaffle = getActiveRaffle();
  const subscription =
    store.subscriptions.find((s) => s.memberId === member.id) ?? null;
  const plan = subscription ? getPlanBySlug(subscription.planSlug) : null;

  const memberTickets = store.tickets.filter((t) => t.memberId === member.id);
  const currentTickets = memberTickets.filter(
    (t) => t.raffleId === activeRaffle.id
  );
  const historicalTickets = memberTickets
    .filter((t) => t.raffleId !== activeRaffle.id)
    .map((t) => {
      const raffle = store.raffles.find((r) => r.id === t.raffleId);
      return {
        ...t,
        raffleTitle: raffle?.title ?? t.cycleYm,
        monthLabel: raffle?.monthLabel ?? t.cycleYm,
        won: raffle?.winnerTicketId === t.id,
      };
    });

  const payments = store.payments.filter((p) => p.memberId === member.id);
  const referrals = store.referrals.filter(
    (r) => r.referrerMemberId === member.id
  );

  const demoMembers = store.members.map((m) => {
    const sub = store.subscriptions.find((s) => s.memberId === m.id);
    const p = sub ? getPlanBySlug(sub.planSlug) : null;
    return {
      id: m.id,
      fullName: m.fullName,
      email: m.email,
      planName: p?.name ?? "Sin plan",
      status: sub?.status ?? "pending",
    };
  });

  return NextResponse.json({
    ok: true,
    member,
    subscription,
    plan,
    activeRaffle,
    currentTickets,
    historicalTickets,
    payments,
    referrals,
    referralUrl: `${getAppBaseUrl()}/?ref=${member.referralCode}`,
    sponsors: store.sponsors,
    shabbatGuard: checkShabbatGuard(),
    demoMembers,
  });
}
