import { NextResponse } from "next/server";
import {
  getMemberSessionFromCookies,
  setMemberSessionCookie,
} from "@/lib/auth";
import { getAppBaseUrl } from "@/lib/format";
import {
  findMemberByPreapprovalId,
  findMemberByQuery,
  getActiveRaffle,
  getMemberPortalData,
  listDemoMemberOptions,
  listSponsors,
} from "@/lib/repository";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { getStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const liveMode = isSupabaseConfigured();
    const url = new URL(request.url);
    const memberIdParam = url.searchParams.get("memberId")?.trim() || "";
    const emailParam = url.searchParams.get("email")?.trim() || "";
    const queryParam = url.searchParams.get("q")?.trim() || "";
    const sandboxPreapproval =
      url.searchParams.get("sandbox_preapproval")?.trim() || "";

    const session = await getMemberSessionFromCookies();
    let targetMemberId: string | null = session?.memberId ?? null;
    let shouldSetCookie = false;

    if (sandboxPreapproval) {
      const byPreapproval = await findMemberByPreapprovalId(sandboxPreapproval);
      if (byPreapproval) {
        targetMemberId = byPreapproval.id;
        shouldSetCookie = true;
      }
    }

    if (!liveMode) {
      // En modo sandbox permitimos cambiar rápidamente entre perfiles demo o buscar por query
      const explicitQuery = memberIdParam || emailParam || queryParam;
      if (explicitQuery) {
        const matched = await findMemberByQuery(explicitQuery);
        if (matched) {
          targetMemberId = matched.id;
          shouldSetCookie = true;
        }
      }
      if (!targetMemberId) {
        const firstDemo = getStore().members[0];
        if (firstDemo) {
          targetMemberId = firstDemo.id;
          shouldSetCookie = true;
        }
      }
    } else if (!targetMemberId && (emailParam || queryParam)) {
      // En modo producción solo resolvemos un lookup explícito (correo/teléfono/código), nunca memberId arbitrario ni lista de socios
      const matched = await findMemberByQuery(emailParam || queryParam);
      if (matched) {
        targetMemberId = matched.id;
        shouldSetCookie = true;
      }
    }

    const demoMembers = await listDemoMemberOptions();

    if (!targetMemberId) {
      const [activeRaffle, sponsors] = await Promise.all([
        getActiveRaffle(),
        listSponsors(),
      ]);
      return NextResponse.json({
        ok: true,
        authenticated: false,
        mode: liveMode ? "live" : "sandbox",
        member: null,
        subscription: null,
        plan: null,
        activeRaffle,
        currentTickets: [],
        historicalTickets: [],
        payments: [],
        referrals: [],
        referralUrl: getAppBaseUrl(),
        sponsors,
        shabbatGuard: checkShabbatGuard(),
        demoMembers,
      });
    }

    const portal = await getMemberPortalData(targetMemberId);
    if (!portal) {
      const [activeRaffle, sponsors] = await Promise.all([
        getActiveRaffle(),
        listSponsors(),
      ]);
      return NextResponse.json({
        ok: true,
        authenticated: false,
        mode: liveMode ? "live" : "sandbox",
        member: null,
        subscription: null,
        plan: null,
        activeRaffle,
        currentTickets: [],
        historicalTickets: [],
        payments: [],
        referrals: [],
        referralUrl: getAppBaseUrl(),
        sponsors,
        shabbatGuard: checkShabbatGuard(),
        demoMembers,
      });
    }

    const response = NextResponse.json({
      ok: true,
      authenticated: true,
      mode: liveMode ? "live" : "sandbox",
      ...portal,
      referralUrl: `${getAppBaseUrl()}/?ref=${portal.member.referralCode}`,
      shabbatGuard: checkShabbatGuard(),
      demoMembers,
    });

    if (shouldSetCookie) {
      setMemberSessionCookie(response, portal.member.id);
    }

    return response;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error cargando el portal del socio";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
