import { LandingPageClient } from "@/components/LandingPageClient";
import { getPublicOverview } from "@/lib/repository";
import { getIntegrationStatus } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const overview = await getPublicOverview();

  return (
    <LandingPageClient
      initialData={{
        ...overview,
        integrations: getIntegrationStatus(),
      }}
    />
  );
}
