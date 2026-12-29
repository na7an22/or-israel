import { MemberPortalClient } from "@/components/MemberPortalClient";

export const dynamic = "force-dynamic";

export default async function MiCuentaPage({
  searchParams,
}: {
  searchParams: Promise<{
    memberId?: string;
    sandbox_preapproval?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <MemberPortalClient
      initialMemberId={params.memberId}
      initialSandboxPreapproval={params.sandbox_preapproval}
    />
  );
}
