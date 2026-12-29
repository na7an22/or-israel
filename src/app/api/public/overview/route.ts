import { NextResponse } from "next/server";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { getActiveRaffle, getStore } from "@/lib/store";
import { getIntegrationStatus } from "@/lib/supabase";

export async function GET() {
  const store = getStore();
  const activeRaffle = getActiveRaffle();
  const activeTicketsCount = store.tickets.filter(
    (t) => t.raffleId === activeRaffle.id
  ).length;
  const activeMembersCount = store.subscriptions.filter(
    (s) => s.status === "authorized"
  ).length;

  return NextResponse.json({
    ok: true,
    activeRaffle,
    upcomingRaffles: store.raffles.filter((r) => r.status === "scheduled"),
    plans: store.plans,
    sponsors: store.sponsors,
    winners: store.winners,
    stats: {
      activeMembersCount,
      activeTicketsCount,
      monthlyBreakfastsFunded: 420,
      weeklyTorahClasses: 14,
      kidsInIrgun: 65,
    },
    integrations: getIntegrationStatus(),
    shabbatGuard: checkShabbatGuard(),
  });
}
