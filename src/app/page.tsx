import { LandingPageClient } from "@/components/LandingPageClient";
import { getActiveRaffle, getStore } from "@/lib/store";
import { getIntegrationStatus } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const store = getStore();
  const activeRaffle = getActiveRaffle();
  const activeTicketsCount = store.tickets.filter(
    (t) => t.raffleId === activeRaffle.id
  ).length;
  const activeMembersCount = store.subscriptions.filter(
    (s) => s.status === "authorized"
  ).length;

  return (
    <LandingPageClient
      initialData={{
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
      }}
    />
  );
}
