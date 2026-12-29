import crypto from "crypto";
import { computeMpFee, normalizeMexicanPhone } from "@/lib/format";
import {
  appendMessageLog as sandboxAppendMessageLog,
  computeRosterHash as sandboxComputeRosterHash,
  createOrUpdateMemberWithSubscription as sandboxCreateOrUpdateMemberWithSubscription,
  executeAuditableDraw as sandboxExecuteAuditableDraw,
  findMemberByQuery as sandboxFindMemberByQuery,
  generateReferralCode,
  getActiveRaffle as sandboxGetActiveRaffle,
  getPlanBySlug as sandboxGetPlanBySlug,
  getStore,
  recordApprovedPaymentAndIssueTickets as sandboxRecordApprovedPaymentAndIssueTickets,
  recordRejectedPayment as sandboxRecordRejectedPayment,
  recordWebhookIdempotency as sandboxRecordWebhookIdempotency,
} from "@/lib/store";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import type {
  Member,
  MessageChannel,
  MessageLog,
  MessageStatus,
  MessageTemplate,
  Payment,
  Plan,
  PlanSlug,
  Raffle,
  RaffleStatus,
  Referral,
  SponsorPerk,
  Subscription,
  SubscriptionStatus,
  Ticket,
  TicketSource,
  WebhookEventRecord,
  WinnerStory,
} from "@/lib/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SPANISH_MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

export function formatCycleMonthLabel(cycleYm: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(cycleYm.trim());
  if (!match) return cycleYm;
  const year = match[1];
  const monthIdx = Number.parseInt(match[2], 10) - 1;
  const monthName = SPANISH_MONTHS[monthIdx];
  return monthName ? `${monthName} ${year}` : cycleYm;
}

function defaultBadgeForSlug(slug: PlanSlug): string | undefined {
  if (slug === "tora") return "Más popular";
  if (slug === "keter") return "Upgrade Premium";
  return undefined;
}

function envMpPlanIdForSlug(slug: PlanSlug): string | null {
  if (slug === "or") return process.env.MERCADOPAGO_PLAN_OR_ID || null;
  if (slug === "tora") return process.env.MERCADOPAGO_PLAN_TORA_ID || null;
  if (slug === "keter") return process.env.MERCADOPAGO_PLAN_KETER_ID || null;
  return null;
}

// ----------------------------------------------------------------------------
// Row mappers (Supabase Postgres -> Domain Types)
// ----------------------------------------------------------------------------

interface DbPlanRow {
  id: string;
  slug: PlanSlug;
  name: string;
  subtitle: string;
  mp_plan_id: string | null;
  amount_mxn: number;
  tickets_per_month: number;
  is_premium: boolean;
  prize_level: string;
  perks: unknown;
  badge?: string | null;
  is_active: boolean;
  sort_order: number;
}

interface DbMemberRow {
  id: string;
  full_name: string;
  email: string;
  phone_e164: string;
  kapso_bsuid: string | null;
  referral_code: string;
  referred_by: string | null;
  notify_whatsapp: boolean;
  notify_email: boolean;
  created_at: string;
}

interface DbSubscriptionRow {
  id: string;
  member_id: string;
  plan_id: string;
  mp_preapproval_id: string | null;
  mp_init_point: string | null;
  status: SubscriptionStatus;
  billing_day: number;
  next_payment_date: string | null;
  created_at: string;
}

interface DbPaymentRow {
  id: string;
  subscription_id: string;
  member_id: string;
  mp_payment_id: string;
  cycle_ym: string;
  amount_mxn: number | string;
  mp_fee_mxn: number | string;
  status: Payment["status"];
  failure_reason: string | null;
  retry_count: number;
  paid_at: string | null;
  created_at: string;
}

interface DbRaffleRow {
  id: string;
  cycle_ym: string;
  month_label?: string | null;
  title: string;
  description: string;
  standard_prize: string;
  premium_prize: string;
  estimated_value_mxn: number;
  sponsor_name: string | null;
  sponsor_category?: string | null;
  closes_at: string;
  status: RaffleStatus;
  draw_hash: string | null;
  draw_seed: string | null;
  winner_ticket_id: string | null;
  drawn_at: string | null;
  impact_summary: string | null;
  winner_testimonial?: string | null;
}

interface DbTicketRow {
  id: string;
  raffle_id: string;
  member_id: string;
  payment_id: string | null;
  folio_code: string;
  source: TicketSource;
  is_premium_eligible: boolean;
  created_at: string;
}

interface DbReferralRow {
  id: string;
  referrer_member_id: string;
  referred_member_id: string;
  cycle_ym: string;
  status: Referral["status"];
  bonus_ticket_id: string | null;
  created_at: string;
}

interface DbSponsorRow {
  id: string;
  business_name: string;
  category: string;
  perk_title: string;
  perk_description: string;
  discount_code: string;
  location: string;
  valid_until: string | null;
  is_featured: boolean;
  is_active: boolean;
}

interface DbMessageLogRow {
  id: string;
  member_id: string | null;
  channel: MessageChannel;
  template: MessageTemplate;
  recipient: string;
  subject_or_title: string;
  preview: string;
  status: MessageStatus;
  provider_message_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface DbWebhookEventRow {
  id: string;
  provider: "mercadopago" | "kapso" | "resend";
  external_event_id: string;
  event_type: string;
  payload_hash: string;
  status: "processed" | "ignored" | "failed";
  processed_at: string;
}

function mapPlan(row: DbPlanRow): Plan {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    mpPlanId: row.mp_plan_id || envMpPlanIdForSlug(row.slug),
    amountMxn: Number(row.amount_mxn),
    ticketsPerMonth: Number(row.tickets_per_month),
    isPremium: Boolean(row.is_premium),
    prizeLevel: row.prize_level,
    perks: Array.isArray(row.perks)
      ? row.perks.map((item) => String(item))
      : [],
    badge: row.badge || defaultBadgeForSlug(row.slug),
  };
}

function mapMember(row: DbMemberRow): Member {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phoneE164: row.phone_e164,
    kapsoBsuid: row.kapso_bsuid,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    notifyWhatsapp: Boolean(row.notify_whatsapp),
    notifyEmail: Boolean(row.notify_email),
    createdAt: row.created_at,
  };
}

function mapSubscription(
  row: DbSubscriptionRow,
  planSlugById: Map<string, PlanSlug>
): Subscription {
  return {
    id: row.id,
    memberId: row.member_id,
    planId: row.plan_id,
    planSlug: planSlugById.get(row.plan_id) ?? "or",
    mpPreapprovalId: row.mp_preapproval_id ?? "",
    mpInitPoint: row.mp_init_point ?? "",
    status: row.status,
    billingDay: Number(row.billing_day),
    nextPaymentDate:
      row.next_payment_date ?? new Date().toISOString().slice(0, 10),
    createdAt: row.created_at,
  };
}

function mapPayment(row: DbPaymentRow): Payment {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    memberId: row.member_id,
    mpPaymentId: row.mp_payment_id,
    cycleYm: row.cycle_ym,
    amountMxn: Number(row.amount_mxn),
    mpFeeMxn: Number(row.mp_fee_mxn),
    status: row.status,
    failureReason: row.failure_reason ?? undefined,
    retryCount: Number(row.retry_count ?? 0),
    paidAt: row.paid_at,
    createdAt: row.created_at,
  };
}

function mapTicket(
  row: DbTicketRow,
  cycleYmByRaffleId: Map<string, string>
): Ticket {
  return {
    id: row.id,
    raffleId: row.raffle_id,
    cycleYm: cycleYmByRaffleId.get(row.raffle_id) ?? "",
    memberId: row.member_id,
    paymentId: row.payment_id,
    folioCode: row.folio_code,
    source: row.source,
    isPremiumEligible: Boolean(row.is_premium_eligible),
    createdAt: row.created_at,
  };
}

function mapSponsor(row: DbSponsorRow): SponsorPerk {
  return {
    id: row.id,
    businessName: row.business_name,
    category: row.category,
    perkTitle: row.perk_title,
    perkDescription: row.perk_description,
    discountCode: row.discount_code,
    location: row.location,
    validUntil: row.valid_until ?? "2027-12-31",
    isFeatured: Boolean(row.is_featured),
  };
}

function mapWebhookEvent(row: DbWebhookEventRow): WebhookEventRecord {
  return {
    id: row.id,
    provider: row.provider,
    externalEventId: row.external_event_id,
    eventType: row.event_type,
    payloadHash: row.payload_hash,
    status: row.status,
    processedAt: row.processed_at,
  };
}

function buildFallbackRaffle(): Raffle {
  const closes = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  closes.setHours(20, 0, 0, 0);
  const ym = closes.toISOString().slice(0, 7);
  return {
    id: "raffle-unseeded",
    cycleYm: ym,
    monthLabel: formatCycleMonthLabel(ym),
    title: "Próxima Rifa Mensual Or Israel México",
    description:
      "Configura la rifa del mes desde el Panel de Administración (/admin) o aplica la migración 0002 en Supabase.",
    standardPrize: "Premio mensual por anunciar",
    premiumPrize: "Upgrade Socio Kéter Premium",
    estimatedValueMxn: 28000,
    sponsorName: "Comité Or Israel México",
    sponsorCategory: "Comunidad",
    closesAt: closes.toISOString(),
    status: "scheduled",
    drawHash: null,
    drawSeed: null,
    winnerTicketId: null,
    winnerFolioCode: null,
    winnerMemberName: null,
    winnerPlanName: null,
    winnerGotPremiumUpgrade: false,
    drawnAt: null,
    impactSummary:
      "Fondos destinados a tefilot diarias, desayunos de Shajarit, clases de Torá, Irgún infantil y seudot de Shabat.",
  };
}

async function hydrateRaffles(rows: DbRaffleRow[]): Promise<Raffle[]> {
  const client = getSupabaseAdmin();
  if (!client || rows.length === 0) {
    return rows.map((row) => ({
      id: row.id,
      cycleYm: row.cycle_ym,
      monthLabel: row.month_label || formatCycleMonthLabel(row.cycle_ym),
      title: row.title,
      description: row.description,
      standardPrize: row.standard_prize,
      premiumPrize: row.premium_prize,
      estimatedValueMxn: Number(row.estimated_value_mxn),
      sponsorName: row.sponsor_name || "Comité Or Israel México",
      sponsorCategory: row.sponsor_category || "Patrocinador Comunitario",
      closesAt: row.closes_at,
      status: row.status,
      drawHash: row.draw_hash,
      drawSeed: row.draw_seed,
      winnerTicketId: row.winner_ticket_id,
      winnerFolioCode: null,
      winnerMemberName: null,
      winnerPlanName: null,
      winnerGotPremiumUpgrade: false,
      drawnAt: row.drawn_at,
      impactSummary:
        row.impact_summary ||
        "Fondos destinados a tefilot diarias, desayunos de Shajarit, clases de Torá y actividades comunitarias en Or Israel.",
    }));
  }

  const winnerTicketIds = rows
    .map((r) => r.winner_ticket_id)
    .filter((id): id is string => Boolean(id));

  const ticketById = new Map<string, DbTicketRow>();
  const memberNameById = new Map<string, string>();
  const planNameByMemberId = new Map<string, string>();

  if (winnerTicketIds.length > 0) {
    const { data: ticketRows } = await client
      .from("tickets")
      .select("id, raffle_id, member_id, payment_id, folio_code, source, is_premium_eligible, created_at")
      .in("id", winnerTicketIds);

    const typedTickets = (ticketRows ?? []) as DbTicketRow[];
    for (const t of typedTickets) {
      ticketById.set(t.id, t);
    }

    const memberIds = [...new Set(typedTickets.map((t) => t.member_id))];
    if (memberIds.length > 0) {
      const [{ data: memberRows }, { data: subRows }, plans] = await Promise.all(
        [
          client.from("members").select("id, full_name").in("id", memberIds),
          client
            .from("subscriptions")
            .select("member_id, plan_id, created_at")
            .in("member_id", memberIds)
            .order("created_at", { ascending: false }),
          listPlans(),
        ]
      );

      for (const m of (memberRows ?? []) as Array<{ id: string; full_name: string }>) {
        memberNameById.set(m.id, m.full_name);
      }

      const planNameById = new Map(plans.map((p) => [p.id, p.name]));
      for (const s of (subRows ?? []) as Array<{
        member_id: string;
        plan_id: string;
      }>) {
        if (!planNameByMemberId.has(s.member_id)) {
          planNameByMemberId.set(
            s.member_id,
            planNameById.get(s.plan_id) ?? "Socio Or Israel"
          );
        }
      }
    }
  }

  return rows.map((row) => {
    const winnerTicket = row.winner_ticket_id
      ? ticketById.get(row.winner_ticket_id)
      : undefined;
    return {
      id: row.id,
      cycleYm: row.cycle_ym,
      monthLabel: row.month_label || formatCycleMonthLabel(row.cycle_ym),
      title: row.title,
      description: row.description,
      standardPrize: row.standard_prize,
      premiumPrize: row.premium_prize,
      estimatedValueMxn: Number(row.estimated_value_mxn),
      sponsorName: row.sponsor_name || "Comité Or Israel México",
      sponsorCategory: row.sponsor_category || "Patrocinador Comunitario",
      closesAt: row.closes_at,
      status: row.status,
      drawHash: row.draw_hash,
      drawSeed: row.draw_seed,
      winnerTicketId: row.winner_ticket_id,
      winnerFolioCode: winnerTicket?.folio_code ?? null,
      winnerMemberName: winnerTicket
        ? (memberNameById.get(winnerTicket.member_id) ?? null)
        : null,
      winnerPlanName: winnerTicket
        ? (planNameByMemberId.get(winnerTicket.member_id) ?? null)
        : null,
      winnerGotPremiumUpgrade: Boolean(winnerTicket?.is_premium_eligible),
      drawnAt: row.drawn_at,
      impactSummary:
        row.impact_summary ||
        "Fondos destinados a tefilot diarias, desayunos de Shajarit, clases de Torá y actividades comunitarias en Or Israel.",
    };
  });
}

async function allocateFolioCodesSupabase(count: number): Promise<string[]> {
  const client = getSupabaseAdmin();
  if (!client) throw new Error("Supabase no está configurado");

  // 1. Preferir función RPC atómica (migración 0002)
  const rpcResult = await client.rpc("allocate_ticket_folios", {
    p_count: count,
  });
  if (
    !rpcResult.error &&
    Array.isArray(rpcResult.data) &&
    rpcResult.data.length === count
  ) {
    return rpcResult.data.map((code) => String(code));
  }

  // 2. Fallback seguro si la migración 0002 aún no se aplicó
  const { data: existingFolios } = await client
    .from("tickets")
    .select("folio_code")
    .order("created_at", { ascending: false })
    .limit(500);

  let maxNum = 100;
  for (const row of (existingFolios ?? []) as Array<{ folio_code: string }>) {
    const match = /(\d+)$/.exec(row.folio_code);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }

  return Array.from({ length: count }, (_, idx) => {
    const next = maxNum + idx + 1;
    return `#OI-${String(next).padStart(4, "0")}`;
  });
}

// ----------------------------------------------------------------------------
// 1. Catalog & Public Queries
// ----------------------------------------------------------------------------

export async function listPlans(): Promise<Plan[]> {
  if (!isSupabaseConfigured()) {
    return getStore().plans;
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("plans")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Error consultando planes en Supabase: ${error.message}`);
  }

  return ((data ?? []) as DbPlanRow[]).map(mapPlan);
}

export async function getPlanBySlug(slug: PlanSlug): Promise<Plan> {
  if (!isSupabaseConfigured()) {
    return sandboxGetPlanBySlug(slug);
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("plans")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error || !data) {
    throw new Error(`Plan no encontrado en Supabase: ${slug}`);
  }

  return mapPlan(data as DbPlanRow);
}

export async function listRaffles(): Promise<Raffle[]> {
  if (!isSupabaseConfigured()) {
    return getStore().raffles;
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("raffles")
    .select("*")
    .order("closes_at", { ascending: false });

  if (error) {
    throw new Error(`Error consultando rifas en Supabase: ${error.message}`);
  }

  return hydrateRaffles((data ?? []) as DbRaffleRow[]);
}

export async function getActiveRaffle(): Promise<Raffle> {
  if (!isSupabaseConfigured()) {
    return sandboxGetActiveRaffle();
  }

  const raffles = await listRaffles();
  return (
    raffles.find((r) => r.status === "active") ??
    raffles.find((r) => r.status === "scheduled") ??
    raffles[0] ??
    buildFallbackRaffle()
  );
}

export async function listSponsors(): Promise<SponsorPerk[]> {
  if (!isSupabaseConfigured()) {
    return getStore().sponsors;
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("sponsors_perks")
    .select("*")
    .eq("is_active", true)
    .order("is_featured", { ascending: false })
    .order("business_name", { ascending: true });

  if (error) {
    throw new Error(
      `Error consultando patrocinadores en Supabase: ${error.message}`
    );
  }

  return ((data ?? []) as DbSponsorRow[]).map(mapSponsor);
}

export async function listWinners(): Promise<WinnerStory[]> {
  if (!isSupabaseConfigured()) {
    return getStore().winners;
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("raffles")
    .select("*")
    .eq("status", "drawn")
    .not("winner_ticket_id", "is", null)
    .order("drawn_at", { ascending: false })
    .limit(12);

  if (error) {
    throw new Error(`Error consultando ganadores en Supabase: ${error.message}`);
  }

  const rawRows = (data ?? []) as DbRaffleRow[];
  const hydrated = await hydrateRaffles(rawRows);
  const testimonialById = new Map(
    rawRows.map((r) => [r.id, r.winner_testimonial])
  );

  return hydrated
    .filter((r) => r.winnerFolioCode && r.winnerMemberName)
    .map((r) => ({
      id: `win-${r.id}`,
      cycleYm: r.cycleYm,
      monthLabel: r.monthLabel,
      winnerName: r.winnerMemberName!,
      planName: r.winnerPlanName || "Socio Or Israel",
      folioCode: r.winnerFolioCode!,
      prizeWon: r.winnerGotPremiumUpgrade
        ? `${r.premiumPrize} (Upgrade Premium)`
        : r.standardPrize,
      upgradedPremium: r.winnerGotPremiumUpgrade,
      testimonial:
        testimonialById.get(r.id) ||
        "Ganador seleccionado mediante sorteo auditable SHA-256 en el panel oficial del comité de Or Israel México.",
      drawHashShort: r.drawHash
        ? `${r.drawHash.slice(0, 8)}...${r.drawHash.slice(-6)}`
        : "auditado",
    }));
}

export async function getPublicOverview(): Promise<{
  activeRaffle: Raffle;
  upcomingRaffles: Raffle[];
  plans: Plan[];
  sponsors: SponsorPerk[];
  winners: WinnerStory[];
  stats: {
    activeMembersCount: number;
    activeTicketsCount: number;
    monthlyBreakfastsFunded: number;
    weeklyTorahClasses: number;
    kidsInIrgun: number;
  };
}> {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    const activeRaffle = sandboxGetActiveRaffle();
    return {
      activeRaffle,
      upcomingRaffles: store.raffles.filter((r) => r.status === "scheduled"),
      plans: store.plans,
      sponsors: store.sponsors,
      winners: store.winners,
      stats: {
        activeMembersCount: store.subscriptions.filter(
          (s) => s.status === "authorized"
        ).length,
        activeTicketsCount: store.tickets.filter(
          (t) => t.raffleId === activeRaffle.id
        ).length,
        monthlyBreakfastsFunded: 420,
        weeklyTorahClasses: 14,
        kidsInIrgun: 65,
      },
    };
  }

  const client = getSupabaseAdmin()!;
  const [plans, raffles, sponsors, winners, activeSubsRes] = await Promise.all([
    listPlans(),
    listRaffles(),
    listSponsors(),
    listWinners(),
    client
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("status", "authorized"),
  ]);

  const activeRaffle =
    raffles.find((r) => r.status === "active") ??
    raffles.find((r) => r.status === "scheduled") ??
    raffles[0] ??
    buildFallbackRaffle();

  let activeTicketsCount = 0;
  if (isUuid(activeRaffle.id)) {
    const { count } = await client
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("raffle_id", activeRaffle.id);
    activeTicketsCount = count ?? 0;
  }

  return {
    activeRaffle,
    upcomingRaffles: raffles
      .filter((r) => r.status === "scheduled")
      .sort((a, b) => a.closesAt.localeCompare(b.closesAt)),
    plans,
    sponsors,
    winners,
    stats: {
      activeMembersCount: activeSubsRes.count ?? 0,
      activeTicketsCount,
      monthlyBreakfastsFunded: 420,
      weeklyTorahClasses: 14,
      kidsInIrgun: 65,
    },
  };
}

// ----------------------------------------------------------------------------
// 2. Members & Portal Queries
// ----------------------------------------------------------------------------

export async function findMemberByQuery(query: string): Promise<Member | null> {
  const cleaned = query.trim();
  if (!cleaned) return null;

  if (!isSupabaseConfigured()) {
    return sandboxFindMemberByQuery(cleaned) ?? null;
  }

  const client = getSupabaseAdmin()!;

  if (isUuid(cleaned)) {
    const { data } = await client
      .from("members")
      .select("*")
      .eq("id", cleaned)
      .maybeSingle();
    if (data) return mapMember(data as DbMemberRow);
  }

  if (cleaned.includes("@")) {
    const { data } = await client
      .from("members")
      .select("*")
      .eq("email", cleaned.toLowerCase())
      .maybeSingle();
    if (data) return mapMember(data as DbMemberRow);
  }

  // Código de referido / socio (exacto en mayúsculas)
  const upperCode = cleaned.toUpperCase();
  if (/^[A-Z0-9_-]{4,24}$/.test(upperCode)) {
    const { data } = await client
      .from("members")
      .select("*")
      .eq("referral_code", upperCode)
      .maybeSingle();
    if (data) return mapMember(data as DbMemberRow);
  }

  // BSUID de Kapso
  const { data: bsuidMatch } = await client
    .from("members")
    .select("*")
    .eq("kapso_bsuid", cleaned)
    .maybeSingle();
  if (bsuidMatch) return mapMember(bsuidMatch as DbMemberRow);

  // Teléfono WhatsApp (al menos 10 dígitos para evitar coincidencias parciales inseguras)
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length >= 10) {
    const normalizedPhone = normalizeMexicanPhone(digits);
    const { data: exactPhone } = await client
      .from("members")
      .select("*")
      .eq("phone_e164", normalizedPhone)
      .maybeSingle();
    if (exactPhone) return mapMember(exactPhone as DbMemberRow);

    const last10 = digits.slice(-10);
    const { data: suffixPhone } = await client
      .from("members")
      .select("*")
      .ilike("phone_e164", `%${last10}`)
      .limit(1)
      .maybeSingle();
    if (suffixPhone) return mapMember(suffixPhone as DbMemberRow);
  }

  return null;
}

export async function findMemberByPreapprovalId(
  preapprovalId: string
): Promise<Member | null> {
  const cleaned = preapprovalId.trim();
  if (!cleaned) return null;

  if (!isSupabaseConfigured()) {
    const store = getStore();
    const sub = store.subscriptions.find(
      (s) => s.mpPreapprovalId === cleaned || s.id === cleaned
    );
    if (!sub) return null;
    return store.members.find((m) => m.id === sub.memberId) ?? null;
  }

  const client = getSupabaseAdmin()!;
  const { data: subRow } = await client
    .from("subscriptions")
    .select("member_id")
    .eq("mp_preapproval_id", cleaned)
    .maybeSingle();

  if (!subRow?.member_id) return null;
  return findMemberByQuery(String(subRow.member_id));
}

export async function listMembers(): Promise<Member[]> {
  if (!isSupabaseConfigured()) {
    return getStore().members;
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("members")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Error consultando socios en Supabase: ${error.message}`);
  }

  return ((data ?? []) as DbMemberRow[]).map(mapMember);
}

export async function listDemoMemberOptions(): Promise<
  Array<{
    id: string;
    fullName: string;
    email: string;
    planName: string;
    status: string;
  }>
> {
  // Nunca exponer la lista de socios en modo Supabase producción
  if (isSupabaseConfigured()) {
    return [];
  }

  const store = getStore();
  return store.members.map((m) => {
    const sub = store.subscriptions.find((s) => s.memberId === m.id);
    const plan = sub ? sandboxGetPlanBySlug(sub.planSlug) : null;
    return {
      id: m.id,
      fullName: m.fullName,
      email: m.email,
      planName: plan?.name ?? "Sin plan",
      status: sub?.status ?? "pending",
    };
  });
}

export async function getMemberPortalData(memberId: string): Promise<{
  member: Member;
  subscription: Subscription | null;
  plan: Plan | null;
  activeRaffle: Raffle;
  currentTickets: Ticket[];
  historicalTickets: Array<
    Ticket & { raffleTitle: string; monthLabel: string; won: boolean }
  >;
  payments: Payment[];
  referrals: Referral[];
  sponsors: SponsorPerk[];
} | null> {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    const member = sandboxFindMemberByQuery(memberId);
    if (!member) return null;

    const activeRaffle = sandboxGetActiveRaffle();
    const subscription =
      store.subscriptions.find((s) => s.memberId === member.id) ?? null;
    const plan = subscription
      ? sandboxGetPlanBySlug(subscription.planSlug)
      : null;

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

    return {
      member,
      subscription,
      plan,
      activeRaffle,
      currentTickets,
      historicalTickets,
      payments: store.payments.filter((p) => p.memberId === member.id),
      referrals: store.referrals.filter((r) => r.referrerMemberId === member.id),
      sponsors: store.sponsors,
    };
  }

  const member = await findMemberByQuery(memberId);
  if (!member) return null;

  const client = getSupabaseAdmin()!;
  const [plans, raffles, sponsors, subRes, ticketRes, paymentRes, referralRes] =
    await Promise.all([
      listPlans(),
      listRaffles(),
      listSponsors(),
      client
        .from("subscriptions")
        .select("*")
        .eq("member_id", member.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("tickets")
        .select("*")
        .eq("member_id", member.id)
        .order("created_at", { ascending: false }),
      client
        .from("payments")
        .select("*")
        .eq("member_id", member.id)
        .order("created_at", { ascending: false }),
      client
        .from("referrals")
        .select("*")
        .eq("referrer_member_id", member.id)
        .order("created_at", { ascending: false }),
    ]);

  const planSlugById = new Map(plans.map((p) => [p.id, p.slug]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const raffleById = new Map(raffles.map((r) => [r.id, r]));
  const cycleYmByRaffleId = new Map(raffles.map((r) => [r.id, r.cycleYm]));

  const activeRaffle =
    raffles.find((r) => r.status === "active") ??
    raffles.find((r) => r.status === "scheduled") ??
    raffles[0] ??
    buildFallbackRaffle();

  const subscription = subRes.data
    ? mapSubscription(subRes.data as DbSubscriptionRow, planSlugById)
    : null;
  const plan = subscription ? (planById.get(subscription.planId) ?? null) : null;

  const allTickets = ((ticketRes.data ?? []) as DbTicketRow[]).map((t) =>
    mapTicket(t, cycleYmByRaffleId)
  );
  const currentTickets = allTickets.filter(
    (t) => t.raffleId === activeRaffle.id
  );
  const historicalTickets = allTickets
    .filter((t) => t.raffleId !== activeRaffle.id)
    .map((t) => {
      const raffle = raffleById.get(t.raffleId);
      return {
        ...t,
        raffleTitle: raffle?.title ?? t.cycleYm,
        monthLabel: raffle?.monthLabel ?? formatCycleMonthLabel(t.cycleYm),
        won: raffle?.winnerTicketId === t.id,
      };
    });

  const payments = ((paymentRes.data ?? []) as DbPaymentRow[]).map(mapPayment);

  // Hydrate referrals with referred member name and bonus folio code
  const rawReferrals = (referralRes.data ?? []) as DbReferralRow[];
  const referredIds = [...new Set(rawReferrals.map((r) => r.referred_member_id))];
  const bonusTicketIds = rawReferrals
    .map((r) => r.bonus_ticket_id)
    .filter((id): id is string => Boolean(id));

  const referredNameById = new Map<string, string>();
  const bonusFolioById = new Map<string, string>();

  if (referredIds.length > 0) {
    const { data: refMembers } = await client
      .from("members")
      .select("id, full_name")
      .in("id", referredIds);
    for (const rm of (refMembers ?? []) as Array<{ id: string; full_name: string }>) {
      referredNameById.set(rm.id, rm.full_name);
    }
  }

  if (bonusTicketIds.length > 0) {
    const { data: bonusTickets } = await client
      .from("tickets")
      .select("id, folio_code")
      .in("id", bonusTicketIds);
    for (const bt of (bonusTickets ?? []) as Array<{
      id: string;
      folio_code: string;
    }>) {
      bonusFolioById.set(bt.id, bt.folio_code);
    }
  }

  const referrals: Referral[] = rawReferrals.map((r) => ({
    id: r.id,
    referrerMemberId: r.referrer_member_id,
    referredMemberId: r.referred_member_id,
    referredName: referredNameById.get(r.referred_member_id) ?? "Socio referido",
    cycleYm: r.cycle_ym,
    status: r.status,
    bonusTicketFolio: r.bonus_ticket_id
      ? (bonusFolioById.get(r.bonus_ticket_id) ?? null)
      : null,
    createdAt: r.created_at,
  }));

  return {
    member,
    subscription,
    plan,
    activeRaffle,
    currentTickets,
    historicalTickets,
    payments,
    referrals,
    sponsors,
  };
}

export async function updateMemberPreferences(params: {
  memberId: string;
  notifyWhatsapp?: boolean;
  notifyEmail?: boolean;
  phoneE164?: string;
}): Promise<Member | null> {
  if (!isSupabaseConfigured()) {
    const member = sandboxFindMemberByQuery(params.memberId);
    if (!member) return null;
    if (typeof params.notifyWhatsapp === "boolean") {
      member.notifyWhatsapp = params.notifyWhatsapp;
    }
    if (typeof params.notifyEmail === "boolean") {
      member.notifyEmail = params.notifyEmail;
    }
    if (params.phoneE164) {
      member.phoneE164 = normalizeMexicanPhone(params.phoneE164);
    }
    return member;
  }

  const existing = await findMemberByQuery(params.memberId);
  if (!existing) return null;

  const updates: Record<string, unknown> = {};
  if (typeof params.notifyWhatsapp === "boolean") {
    updates.notify_whatsapp = params.notifyWhatsapp;
  }
  if (typeof params.notifyEmail === "boolean") {
    updates.notify_email = params.notifyEmail;
  }
  if (params.phoneE164) {
    updates.phone_e164 = normalizeMexicanPhone(params.phoneE164);
  }

  if (Object.keys(updates).length === 0) {
    return existing;
  }

  const client = getSupabaseAdmin()!;
  const { data, error } = await client
    .from("members")
    .update(updates)
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(
      `Error actualizando preferencias en Supabase: ${error?.message ?? "sin datos"}`
    );
  }

  return mapMember(data as DbMemberRow);
}

// ----------------------------------------------------------------------------
// 3. Checkout & Subscriptions
// ----------------------------------------------------------------------------

export async function createOrUpdateMemberWithSubscription(params: {
  fullName: string;
  email: string;
  phoneE164: string;
  planSlug: PlanSlug;
  referralCode?: string;
  mpPreapprovalId: string;
  mpInitPoint: string;
  status?: SubscriptionStatus;
}): Promise<{
  member: Member;
  subscription: Subscription;
  plan: Plan;
  referrer?: Member;
}> {
  if (!isSupabaseConfigured()) {
    return sandboxCreateOrUpdateMemberWithSubscription(params);
  }

  const client = getSupabaseAdmin()!;
  const plan = await getPlanBySlug(params.planSlug);
  const normalizedEmail = params.email.trim().toLowerCase();

  let referrer: Member | undefined;
  if (params.referralCode?.trim()) {
    const code = params.referralCode.trim().toUpperCase();
    const { data: refRow } = await client
      .from("members")
      .select("*")
      .eq("referral_code", code)
      .maybeSingle();
    if (refRow && String(refRow.email).toLowerCase() !== normalizedEmail) {
      referrer = mapMember(refRow as DbMemberRow);
    }
  }

  const { data: existingMemberRow } = await client
    .from("members")
    .select("*")
    .eq("email", normalizedEmail)
    .maybeSingle();

  let member: Member;

  if (!existingMemberRow) {
    let insertedMember: DbMemberRow | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidateCode = generateReferralCode(params.fullName);
      const { data: createdRow, error: createErr } = await client
        .from("members")
        .insert({
          full_name: params.fullName.trim(),
          email: normalizedEmail,
          phone_e164: params.phoneE164,
          referral_code: candidateCode,
          referred_by: referrer?.id ?? null,
          notify_whatsapp: true,
          notify_email: true,
        })
        .select("*")
        .single();

      if (!createErr && createdRow) {
        insertedMember = createdRow as DbMemberRow;
        break;
      }
      if (createErr?.code !== "23505") {
        throw new Error(
          `Error registrando socio en Supabase: ${createErr?.message}`
        );
      }
    }

    if (!insertedMember) {
      throw new Error("No se pudo generar un código único para el nuevo socio");
    }

    member = mapMember(insertedMember);

    if (referrer) {
      const activeRaffle = await getActiveRaffle();
      await client.from("referrals").upsert(
        {
          referrer_member_id: referrer.id,
          referred_member_id: member.id,
          cycle_ym: activeRaffle.cycleYm,
          status: "pending",
        },
        { onConflict: "referred_member_id", ignoreDuplicates: true }
      );
    }
  } else {
    const { data: updatedRow, error: updateErr } = await client
      .from("members")
      .update({
        full_name: params.fullName.trim() || existingMemberRow.full_name,
        phone_e164: params.phoneE164 || existingMemberRow.phone_e164,
      })
      .eq("id", existingMemberRow.id)
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      throw new Error(
        `Error actualizando socio en Supabase: ${updateErr?.message}`
      );
    }
    member = mapMember(updatedRow as DbMemberRow);
  }

  const now = new Date();
  const billingDay = Math.min(28, Math.max(1, now.getDate()));
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, billingDay);
  const nextPaymentDate = nextMonth.toISOString().slice(0, 10);

  const { data: existingSubRow } = await client
    .from("subscriptions")
    .select("*")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const planSlugById = new Map<string, PlanSlug>([[plan.id, plan.slug]]);
  let subscription: Subscription;

  if (existingSubRow) {
    const { data: updatedSub, error: subErr } = await client
      .from("subscriptions")
      .update({
        plan_id: plan.id,
        mp_preapproval_id: params.mpPreapprovalId,
        mp_init_point: params.mpInitPoint,
        status: params.status ?? "pending",
        billing_day: billingDay,
        next_payment_date: nextPaymentDate,
      })
      .eq("id", existingSubRow.id)
      .select("*")
      .single();

    if (subErr || !updatedSub) {
      throw new Error(
        `Error actualizando suscripción en Supabase: ${subErr?.message}`
      );
    }
    subscription = mapSubscription(updatedSub as DbSubscriptionRow, planSlugById);
  } else {
    const { data: createdSub, error: subErr } = await client
      .from("subscriptions")
      .insert({
        member_id: member.id,
        plan_id: plan.id,
        mp_preapproval_id: params.mpPreapprovalId,
        mp_init_point: params.mpInitPoint,
        status: params.status ?? "pending",
        billing_day: billingDay,
        next_payment_date: nextPaymentDate,
      })
      .select("*")
      .single();

    if (subErr || !createdSub) {
      throw new Error(
        `Error creando suscripción en Supabase: ${subErr?.message}`
      );
    }
    subscription = mapSubscription(createdSub as DbSubscriptionRow, planSlugById);
  }

  return { member, subscription, plan, referrer };
}

// ----------------------------------------------------------------------------
// 4. Webhooks, Payments, Tickets & Referrals
// ----------------------------------------------------------------------------

export async function recordWebhookIdempotency(params: {
  provider: "mercadopago" | "kapso" | "resend";
  externalEventId: string;
  eventType: string;
  rawPayload: string;
}): Promise<{ alreadyProcessed: boolean; record: WebhookEventRecord }> {
  if (!isSupabaseConfigured()) {
    return sandboxRecordWebhookIdempotency(params);
  }

  const client = getSupabaseAdmin()!;
  const payloadHash = crypto
    .createHash("sha256")
    .update(params.rawPayload)
    .digest("hex");

  const { data, error } = await client
    .from("webhook_events")
    .insert({
      provider: params.provider,
      external_event_id: params.externalEventId,
      event_type: params.eventType,
      payload_hash: payloadHash,
      status: "processed",
    })
    .select("*")
    .single();

  if (!error && data) {
    return {
      alreadyProcessed: false,
      record: mapWebhookEvent(data as DbWebhookEventRow),
    };
  }

  if (error?.code === "23505") {
    const { data: existing } = await client
      .from("webhook_events")
      .select("*")
      .eq("provider", params.provider)
      .eq("external_event_id", params.externalEventId)
      .single();

    if (existing) {
      return {
        alreadyProcessed: true,
        record: mapWebhookEvent(existing as DbWebhookEventRow),
      };
    }

    return {
      alreadyProcessed: true,
      record: {
        id: `dup-${params.externalEventId}`,
        provider: params.provider,
        externalEventId: params.externalEventId,
        eventType: params.eventType,
        payloadHash,
        status: "processed",
        processedAt: new Date().toISOString(),
      },
    };
  }

  throw new Error(
    `Error registrando idempotencia de webhook en Supabase: ${error?.message}`
  );
}

async function findSubscriptionSupabase(
  subscriptionOrPreapprovalId: string
): Promise<DbSubscriptionRow | null> {
  const client = getSupabaseAdmin()!;
  if (isUuid(subscriptionOrPreapprovalId)) {
    const { data } = await client
      .from("subscriptions")
      .select("*")
      .eq("id", subscriptionOrPreapprovalId)
      .maybeSingle();
    if (data) return data as DbSubscriptionRow;
  }

  const { data: byPreapproval } = await client
    .from("subscriptions")
    .select("*")
    .eq("mp_preapproval_id", subscriptionOrPreapprovalId)
    .maybeSingle();

  return (byPreapproval as DbSubscriptionRow | null) ?? null;
}

export async function recordApprovedPaymentAndIssueTickets(params: {
  subscriptionId: string;
  mpPaymentId: string;
  amountMxn?: number;
}): Promise<{
  payment: Payment;
  tickets: Ticket[];
  referralBonusTickets: { member: Member; ticket: Ticket }[];
  member: Member;
  plan: Plan;
  raffle: Raffle;
  isFirstPayment: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return sandboxRecordApprovedPaymentAndIssueTickets(params);
  }

  const client = getSupabaseAdmin()!;
  const subRow = await findSubscriptionSupabase(params.subscriptionId);
  if (!subRow) {
    throw new Error(`Suscripción no encontrada: ${params.subscriptionId}`);
  }

  const [memberRowRes, plans, raffle] = await Promise.all([
    client.from("members").select("*").eq("id", subRow.member_id).single(),
    listPlans(),
    getActiveRaffle(),
  ]);

  if (memberRowRes.error || !memberRowRes.data) {
    throw new Error("Socio no encontrado para la suscripción");
  }
  if (!isUuid(raffle.id)) {
    throw new Error(
      "No existe una rifa activa registrada en Supabase para emitir folios."
    );
  }

  const member = mapMember(memberRowRes.data as DbMemberRow);
  const plan = plans.find((p) => p.id === subRow.plan_id);
  if (!plan) {
    throw new Error("Plan no encontrado para la suscripción");
  }

  const cycleMap = new Map<string, string>([[raffle.id, raffle.cycleYm]]);

  // Idempotencia a nivel de pago (mp_payment_id único)
  const { data: existingPayRow } = await client
    .from("payments")
    .select("*")
    .eq("mp_payment_id", params.mpPaymentId)
    .maybeSingle();

  if (existingPayRow) {
    const { data: existingTicketRows } = await client
      .from("tickets")
      .select("*")
      .eq("payment_id", existingPayRow.id);

    return {
      payment: mapPayment(existingPayRow as DbPaymentRow),
      tickets: ((existingTicketRows ?? []) as DbTicketRow[]).map((t) =>
        mapTicket(t, cycleMap)
      ),
      referralBonusTickets: [],
      member,
      plan,
      raffle,
      isFirstPayment: false,
    };
  }

  const { count: priorApprovedCount } = await client
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("member_id", member.id)
    .eq("status", "approved");

  const isFirstPayment = (priorApprovedCount ?? 0) === 0;
  const amount = params.amountMxn ?? plan.amountMxn;
  const nowIso = new Date().toISOString();

  const { data: insertedPay, error: payErr } = await client
    .from("payments")
    .insert({
      subscription_id: subRow.id,
      member_id: member.id,
      mp_payment_id: params.mpPaymentId,
      cycle_ym: raffle.cycleYm,
      amount_mxn: amount,
      mp_fee_mxn: computeMpFee(amount),
      status: "approved",
      retry_count: 0,
      paid_at: nowIso,
    })
    .select("*")
    .single();

  if (payErr?.code === "23505") {
    // Carrera concurrente resuelta con idempotencia
    const { data: racedPay } = await client
      .from("payments")
      .select("*")
      .eq("mp_payment_id", params.mpPaymentId)
      .single();
    const { data: racedTickets } = await client
      .from("tickets")
      .select("*")
      .eq("payment_id", racedPay?.id);
    return {
      payment: mapPayment(racedPay as DbPaymentRow),
      tickets: ((racedTickets ?? []) as DbTicketRow[]).map((t) =>
        mapTicket(t, cycleMap)
      ),
      referralBonusTickets: [],
      member,
      plan,
      raffle,
      isFirstPayment: false,
    };
  }

  if (payErr || !insertedPay) {
    throw new Error(`Error registrando pago en Supabase: ${payErr?.message}`);
  }

  const payment = mapPayment(insertedPay as DbPaymentRow);

  await client
    .from("subscriptions")
    .update({ status: "authorized" })
    .eq("id", subRow.id);

  // Emitir folios automáticos de suscripción con reintento ante colisión de folio
  let issuedTickets: Ticket[] = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const folioCodes = await allocateFolioCodesSupabase(plan.ticketsPerMonth);
    const ticketInserts = folioCodes.map((folioCode) => ({
      raffle_id: raffle.id,
      member_id: member.id,
      payment_id: payment.id,
      folio_code: folioCode,
      source: "subscription" as TicketSource,
      is_premium_eligible: plan.isPremium,
    }));

    const { data: insertedTickets, error: ticketErr } = await client
      .from("tickets")
      .insert(ticketInserts)
      .select("*");

    if (!ticketErr && insertedTickets) {
      issuedTickets = (insertedTickets as DbTicketRow[]).map((t) =>
        mapTicket(t, cycleMap)
      );
      break;
    }

    if (ticketErr?.code !== "23505" || attempt === 2) {
      throw new Error(
        `Error emitiendo folios en Supabase: ${ticketErr?.message}`
      );
    }
  }

  // Bono de referido (+1 folio al referente y +1 al nuevo socio en primer cobro)
  const referralBonusTickets: { member: Member; ticket: Ticket }[] = [];
  const { data: pendingRef } = await client
    .from("referrals")
    .select("*")
    .eq("referred_member_id", member.id)
    .eq("status", "pending")
    .maybeSingle();

  if (pendingRef) {
    const { data: referrerRow } = await client
      .from("members")
      .select("*")
      .eq("id", pendingRef.referrer_member_id)
      .maybeSingle();

    if (referrerRow) {
      const referrer = mapMember(referrerRow as DbMemberRow);
      const { data: referrerSub } = await client
        .from("subscriptions")
        .select("plan_id")
        .eq("member_id", referrer.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const referrerPlan = referrerSub
        ? plans.find((p) => p.id === referrerSub.plan_id)
        : null;

      const [refFolio, newMemberFolio] = await allocateFolioCodesSupabase(2);

      const { data: bonusRows, error: bonusErr } = await client
        .from("tickets")
        .insert([
          {
            raffle_id: raffle.id,
            member_id: referrer.id,
            payment_id: null,
            folio_code: refFolio,
            source: "referral_bonus" as TicketSource,
            is_premium_eligible: Boolean(referrerPlan?.isPremium),
          },
          {
            raffle_id: raffle.id,
            member_id: member.id,
            payment_id: null,
            folio_code: newMemberFolio,
            source: "referral_bonus" as TicketSource,
            is_premium_eligible: plan.isPremium,
          },
        ])
        .select("*");

      if (!bonusErr && bonusRows && bonusRows.length === 2) {
        const mappedBonus = (bonusRows as DbTicketRow[]).map((t) =>
          mapTicket(t, cycleMap)
        );
        const bonusForReferrer = mappedBonus.find(
          (t) => t.memberId === referrer.id
        );
        const bonusForNewMember = mappedBonus.find(
          (t) => t.memberId === member.id
        );

        if (bonusForReferrer) {
          referralBonusTickets.push({
            member: referrer,
            ticket: bonusForReferrer,
          });
          await client
            .from("referrals")
            .update({
              status: "rewarded",
              bonus_ticket_id: bonusForReferrer.id,
              rewarded_at: nowIso,
            })
            .eq("id", pendingRef.id)
            .eq("status", "pending");
        }
        if (bonusForNewMember) {
          issuedTickets.push(bonusForNewMember);
        }
      }
    }
  }

  return {
    payment,
    tickets: issuedTickets,
    referralBonusTickets,
    member,
    plan,
    raffle,
    isFirstPayment,
  };
}

export async function recordRejectedPayment(params: {
  subscriptionId: string;
  mpPaymentId: string;
  failureReason?: string;
}): Promise<{ payment: Payment; member: Member; plan: Plan; raffle: Raffle }> {
  if (!isSupabaseConfigured()) {
    const res = sandboxRecordRejectedPayment(params);
    return { ...res, raffle: sandboxGetActiveRaffle() };
  }

  const client = getSupabaseAdmin()!;
  const subRow = await findSubscriptionSupabase(params.subscriptionId);
  if (!subRow) {
    throw new Error(`Suscripción no encontrada: ${params.subscriptionId}`);
  }

  const [memberRowRes, plans, raffle] = await Promise.all([
    client.from("members").select("*").eq("id", subRow.member_id).single(),
    listPlans(),
    getActiveRaffle(),
  ]);

  if (memberRowRes.error || !memberRowRes.data) {
    throw new Error("Socio no encontrado");
  }

  const member = mapMember(memberRowRes.data as DbMemberRow);
  const plan = plans.find((p) => p.id === subRow.plan_id);
  if (!plan) {
    throw new Error("Plan no encontrado");
  }

  await client
    .from("subscriptions")
    .update({ status: "past_due" })
    .eq("id", subRow.id);

  const { data: existingPay } = await client
    .from("payments")
    .select("*")
    .eq("mp_payment_id", params.mpPaymentId)
    .maybeSingle();

  if (existingPay) {
    return {
      payment: mapPayment(existingPay as DbPaymentRow),
      member,
      plan,
      raffle,
    };
  }

  const { data: insertedPay, error: payErr } = await client
    .from("payments")
    .insert({
      subscription_id: subRow.id,
      member_id: member.id,
      mp_payment_id: params.mpPaymentId,
      cycle_ym: raffle.cycleYm,
      amount_mxn: plan.amountMxn,
      mp_fee_mxn: 0,
      status: "rejected",
      failure_reason: params.failureReason || "cc_rejected_other_reason",
      retry_count: 1,
      paid_at: null,
    })
    .select("*")
    .single();

  if (payErr || !insertedPay) {
    throw new Error(
      `Error registrando pago rechazado en Supabase: ${payErr?.message}`
    );
  }

  return {
    payment: mapPayment(insertedPay as DbPaymentRow),
    member,
    plan,
    raffle,
  };
}

// ----------------------------------------------------------------------------
// 5. Message Logs
// ----------------------------------------------------------------------------

export async function appendMessageLog(entry: {
  memberId: string | null;
  memberName: string;
  channel: MessageChannel;
  template: MessageTemplate;
  recipient: string;
  subjectOrTitle: string;
  preview: string;
  status: MessageStatus;
  providerMessageId: string | null;
  metadata?: Record<string, unknown>;
}): Promise<MessageLog> {
  if (!isSupabaseConfigured()) {
    return sandboxAppendMessageLog(entry);
  }

  const client = getSupabaseAdmin()!;
  const metadata = {
    ...(entry.metadata ?? {}),
    memberName: entry.memberName,
  };

  const { data, error } = await client
    .from("message_logs")
    .insert({
      member_id: isUuid(entry.memberId) ? entry.memberId : null,
      channel: entry.channel,
      template: entry.template,
      recipient: entry.recipient,
      subject_or_title: entry.subjectOrTitle,
      preview: entry.preview,
      status: entry.status,
      provider_message_id: entry.providerMessageId,
      metadata,
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[Supabase message_logs] insert failed:", error?.message);
    return {
      id: `msg-${crypto.randomBytes(4).toString("hex")}`,
      ...entry,
      createdAt: new Date().toISOString(),
    };
  }

  const row = data as DbMessageLogRow;
  return {
    id: row.id,
    memberId: row.member_id,
    memberName: entry.memberName,
    channel: row.channel,
    template: row.template,
    recipient: row.recipient,
    subjectOrTitle: row.subject_or_title,
    preview: row.preview,
    status: row.status,
    providerMessageId: row.provider_message_id,
    metadata: row.metadata ?? undefined,
    createdAt: row.created_at,
  };
}

// ----------------------------------------------------------------------------
// 6. Admin Overview, Raffles, Auditable Draws & Reminders
// ----------------------------------------------------------------------------

export async function computeRosterHash(raffleId: string): Promise<{
  eligibleTickets: Ticket[];
  rosterHash: string;
}> {
  if (!isSupabaseConfigured()) {
    return sandboxComputeRosterHash(raffleId);
  }

  if (!isUuid(raffleId)) {
    const emptyHash = crypto
      .createHash("sha256")
      .update(`${raffleId}|`)
      .digest("hex");
    return { eligibleTickets: [], rosterHash: emptyHash };
  }

  const client = getSupabaseAdmin()!;
  const [{ data: ticketRows, error }, { data: raffleRow }] = await Promise.all([
    client
      .from("tickets")
      .select("*")
      .eq("raffle_id", raffleId)
      .order("folio_code", { ascending: true }),
    client
      .from("raffles")
      .select("id, cycle_ym")
      .eq("id", raffleId)
      .maybeSingle(),
  ]);

  if (error) {
    throw new Error(`Error consultando padrón de folios: ${error.message}`);
  }

  const cycleMap = new Map<string, string>(
    raffleRow ? [[raffleRow.id, raffleRow.cycle_ym]] : []
  );

  const eligibleTickets = ((ticketRows ?? []) as DbTicketRow[])
    .map((t) => mapTicket(t, cycleMap))
    .sort((a, b) => a.folioCode.localeCompare(b.folioCode));

  const canonical = eligibleTickets
    .map(
      (t) => `${t.folioCode}:${t.memberId}:${t.isPremiumEligible ? "P" : "S"}`
    )
    .join("|");

  const rosterHash = crypto
    .createHash("sha256")
    .update(`${raffleId}|${canonical}`)
    .digest("hex");

  return { eligibleTickets, rosterHash };
}

export async function executeAuditableDraw(params: {
  raffleId: string;
  seed?: string;
}): Promise<{
  raffle: Raffle;
  winnerTicket: Ticket;
  winnerMember: Member;
  winnerPlan: Plan;
  eligibleCount: number;
  prizeAwarded: string;
}> {
  if (!isSupabaseConfigured()) {
    return sandboxExecuteAuditableDraw(params);
  }

  if (!isUuid(params.raffleId)) {
    throw new Error("Rifa no encontrada");
  }

  const client = getSupabaseAdmin()!;
  const { data: raffleRow, error: raffleErr } = await client
    .from("raffles")
    .select("*")
    .eq("id", params.raffleId)
    .single();

  if (raffleErr || !raffleRow) {
    throw new Error("Rifa no encontrada");
  }

  const { eligibleTickets, rosterHash } = await computeRosterHash(
    params.raffleId
  );
  if (eligibleTickets.length === 0) {
    throw new Error("No hay folios elegibles para ejecutar este sorteo");
  }

  const drawSeed =
    params.seed?.trim() ||
    `OR-ISRAEL-${raffleRow.cycle_ym}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const combinedDigest = crypto
    .createHash("sha256")
    .update(`${rosterHash}|${drawSeed}`)
    .digest("hex");

  const numericValue = BigInt(`0x${combinedDigest.slice(0, 16)}`);
  const winnerIndex = Number(numericValue % BigInt(eligibleTickets.length));
  const winnerTicket = eligibleTickets[winnerIndex];

  const [memberRes, subRes, plans] = await Promise.all([
    client
      .from("members")
      .select("*")
      .eq("id", winnerTicket.memberId)
      .single(),
    client
      .from("subscriptions")
      .select("*")
      .eq("member_id", winnerTicket.memberId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    listPlans(),
  ]);

  if (memberRes.error || !memberRes.data) {
    throw new Error("Socio ganador no encontrado");
  }

  const winnerMember = mapMember(memberRes.data as DbMemberRow);
  const winnerPlan =
    (subRes.data ? plans.find((p) => p.id === subRes.data.plan_id) : null) ??
    plans.find((p) => p.slug === "or") ??
    plans[0];

  const prizeAwarded = winnerTicket.isPremiumEligible
    ? String(raffleRow.premium_prize)
    : String(raffleRow.standard_prize);

  const drawnAt = new Date().toISOString();

  const { data: updatedRow, error: updateErr } = await client
    .from("raffles")
    .update({
      status: "drawn",
      draw_seed: drawSeed,
      draw_hash: combinedDigest,
      winner_ticket_id: winnerTicket.id,
      drawn_at: drawnAt,
    })
    .eq("id", params.raffleId)
    .select("*")
    .single();

  if (updateErr || !updatedRow) {
    throw new Error(
      `Error guardando el acta del sorteo en Supabase: ${updateErr?.message}`
    );
  }

  const [hydratedRaffle] = await hydrateRaffles([updatedRow as DbRaffleRow]);

  return {
    raffle: hydratedRaffle,
    winnerTicket,
    winnerMember,
    winnerPlan,
    eligibleCount: eligibleTickets.length,
    prizeAwarded,
  };
}

export async function upsertRaffle(input: {
  id?: string;
  cycleYm: string;
  monthLabel: string;
  title: string;
  description: string;
  standardPrize: string;
  premiumPrize: string;
  estimatedValueMxn: number;
  sponsorName: string;
  sponsorCategory: string;
  closesAt: string;
  status: "active" | "scheduled" | "closed";
  impactSummary: string;
}): Promise<{ raffle: Raffle; created: boolean }> {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    if (input.status === "active") {
      for (const r of store.raffles) {
        if (r.status === "active" && r.id !== input.id) {
          r.status = "scheduled";
        }
      }
    }

    if (input.id) {
      const existing = store.raffles.find((r) => r.id === input.id);
      if (!existing) {
        throw new Error("Rifa no encontrada");
      }
      Object.assign(existing, {
        cycleYm: input.cycleYm,
        monthLabel: input.monthLabel,
        title: input.title,
        description: input.description,
        standardPrize: input.standardPrize,
        premiumPrize: input.premiumPrize,
        estimatedValueMxn: input.estimatedValueMxn,
        sponsorName: input.sponsorName,
        sponsorCategory: input.sponsorCategory,
        closesAt: input.closesAt,
        status: input.status,
        impactSummary: input.impactSummary,
      });
      return { raffle: existing, created: false };
    }

    const created: Raffle = {
      id: `raf-${input.cycleYm}-${crypto.randomBytes(2).toString("hex")}`,
      cycleYm: input.cycleYm,
      monthLabel: input.monthLabel,
      title: input.title,
      description: input.description,
      standardPrize: input.standardPrize,
      premiumPrize: input.premiumPrize,
      estimatedValueMxn: input.estimatedValueMxn,
      sponsorName: input.sponsorName,
      sponsorCategory: input.sponsorCategory,
      closesAt: input.closesAt,
      status: input.status,
      drawHash: null,
      drawSeed: null,
      winnerTicketId: null,
      winnerFolioCode: null,
      winnerMemberName: null,
      winnerPlanName: null,
      winnerGotPremiumUpgrade: false,
      drawnAt: null,
      impactSummary: input.impactSummary,
    };
    store.raffles.unshift(created);
    return { raffle: created, created: true };
  }

  const client = getSupabaseAdmin()!;

  if (input.status === "active") {
    let demoteQuery = client
      .from("raffles")
      .update({ status: "scheduled" })
      .eq("status", "active");
    if (isUuid(input.id)) {
      demoteQuery = demoteQuery.neq("id", input.id);
    }
    await demoteQuery;
  }

  const basePayload = {
    cycle_ym: input.cycleYm,
    title: input.title,
    description: input.description,
    standard_prize: input.standardPrize,
    premium_prize: input.premiumPrize,
    estimated_value_mxn: input.estimatedValueMxn,
    sponsor_name: input.sponsorName,
    closes_at: input.closesAt,
    status: input.status,
    impact_summary: input.impactSummary,
  };

  const extendedPayload = {
    ...basePayload,
    month_label: input.monthLabel,
    sponsor_category: input.sponsorCategory,
  };

  if (isUuid(input.id)) {
    let res = await client
      .from("raffles")
      .update(extendedPayload)
      .eq("id", input.id)
      .select("*")
      .single();

    if (res.error && (res.error.code === "PGRST204" || res.error.code === "42703")) {
      res = await client
        .from("raffles")
        .update(basePayload)
        .eq("id", input.id)
        .select("*")
        .single();
    }

    if (res.error || !res.data) {
      throw new Error(
        `Error actualizando rifa en Supabase: ${res.error?.message ?? "no encontrada"}`
      );
    }

    const [hydrated] = await hydrateRaffles([res.data as DbRaffleRow]);
    return { raffle: hydrated, created: false };
  }

  let insertRes = await client
    .from("raffles")
    .insert(extendedPayload)
    .select("*")
    .single();

  if (
    insertRes.error &&
    (insertRes.error.code === "PGRST204" || insertRes.error.code === "42703")
  ) {
    insertRes = await client
      .from("raffles")
      .insert(basePayload)
      .select("*")
      .single();
  }

  if (insertRes.error || !insertRes.data) {
    throw new Error(
      `Error creando rifa en Supabase: ${insertRes.error?.message}`
    );
  }

  const [hydrated] = await hydrateRaffles([insertRes.data as DbRaffleRow]);
  return { raffle: hydrated, created: true };
}

export async function getAdminOverview() {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    const activeRaffle = sandboxGetActiveRaffle();

    const membersWithDetails = store.members.map((member) => {
      const sub = store.subscriptions.find((s) => s.memberId === member.id);
      const plan = sub ? sandboxGetPlanBySlug(sub.planSlug) : null;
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
    const pendingSubs = store.subscriptions.filter(
      (s) => s.status === "pending"
    );

    const mrrGrossMxn = authorizedSubs.reduce(
      (acc, sub) => acc + sandboxGetPlanBySlug(sub.planSlug).amountMxn,
      0
    );
    const estimatedMpFeesMxn = authorizedSubs.reduce(
      (acc, sub) =>
        acc + computeMpFee(sandboxGetPlanBySlug(sub.planSlug).amountMxn),
      0
    );
    const atRiskMrrMxn = pastDueSubs.reduce(
      (acc, sub) => acc + sandboxGetPlanBySlug(sub.planSlug).amountMxn,
      0
    );

    const { eligibleTickets, rosterHash } = sandboxComputeRosterHash(
      activeRaffle.id
    );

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

    return {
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
    };
  }

  const client = getSupabaseAdmin()!;
  const [
    plans,
    raffles,
    members,
    subsRes,
    paymentsRes,
    logsRes,
    webhooksRes,
  ] = await Promise.all([
    listPlans(),
    listRaffles(),
    listMembers(),
    client
      .from("subscriptions")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("payments")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    client
      .from("message_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40),
    client
      .from("webhook_events")
      .select("id", { count: "exact", head: true }),
  ]);

  const activeRaffle =
    raffles.find((r) => r.status === "active") ??
    raffles.find((r) => r.status === "scheduled") ??
    raffles[0] ??
    buildFallbackRaffle();

  const planSlugById = new Map(plans.map((p) => [p.id, p.slug]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const memberNameById = new Map(members.map((m) => [m.id, m.fullName]));

  const allSubs = ((subsRes.data ?? []) as DbSubscriptionRow[]).map((s) =>
    mapSubscription(s, planSlugById)
  );
  // Última suscripción por socio
  const latestSubByMemberId = new Map<string, Subscription>();
  for (const sub of allSubs) {
    if (!latestSubByMemberId.has(sub.memberId)) {
      latestSubByMemberId.set(sub.memberId, sub);
    }
  }

  const payments = ((paymentsRes.data ?? []) as DbPaymentRow[]).map(mapPayment);
  const latestPaymentByMemberId = new Map<string, Payment>();
  for (const p of payments) {
    if (!latestPaymentByMemberId.has(p.memberId)) {
      latestPaymentByMemberId.set(p.memberId, p);
    }
  }

  const { eligibleTickets, rosterHash } = await computeRosterHash(
    activeRaffle.id
  );
  const ticketsByMemberId = new Map<string, Ticket[]>();
  for (const t of eligibleTickets) {
    const arr = ticketsByMemberId.get(t.memberId) ?? [];
    arr.push(t);
    ticketsByMemberId.set(t.memberId, arr);
  }

  const membersWithDetails = members.map((member) => {
    const sub = latestSubByMemberId.get(member.id) ?? null;
    const plan = sub ? (planById.get(sub.planId) ?? null) : null;
    const activeTickets = ticketsByMemberId.get(member.id) ?? [];

    return {
      ...member,
      subscription: sub,
      planName: plan?.name ?? "Sin plan",
      planSlug: plan?.slug ?? null,
      amountMxn: plan?.amountMxn ?? 0,
      isPremium: Boolean(plan?.isPremium),
      activeFoliosCount: activeTickets.length,
      activeFolios: activeTickets.map((t) => t.folioCode),
      latestPayment: latestPaymentByMemberId.get(member.id) ?? null,
    };
  });

  const latestSubs = [...latestSubByMemberId.values()];
  const authorizedSubs = latestSubs.filter((s) => s.status === "authorized");
  const pastDueSubs = latestSubs.filter((s) => s.status === "past_due");
  const pendingSubs = latestSubs.filter((s) => s.status === "pending");

  const mrrGrossMxn = authorizedSubs.reduce(
    (acc, sub) => acc + (planById.get(sub.planId)?.amountMxn ?? 0),
    0
  );
  const estimatedMpFeesMxn = authorizedSubs.reduce(
    (acc, sub) =>
      acc + computeMpFee(planById.get(sub.planId)?.amountMxn ?? 0),
    0
  );
  const atRiskMrrMxn = pastDueSubs.reduce(
    (acc, sub) => acc + (planById.get(sub.planId)?.amountMxn ?? 0),
    0
  );

  const planBreakdown = plans.map((p) => {
    const count = authorizedSubs.filter((s) => s.planId === p.id).length;
    return {
      slug: p.slug,
      name: p.name,
      amountMxn: p.amountMxn,
      activeCount: count,
      mrrMxn: count * p.amountMxn,
    };
  });

  const messageLogs: MessageLog[] = (
    (logsRes.data ?? []) as DbMessageLogRow[]
  ).map((row) => ({
    id: row.id,
    memberId: row.member_id,
    memberName:
      (row.member_id ? memberNameById.get(row.member_id) : undefined) ||
      (typeof row.metadata?.memberName === "string"
        ? row.metadata.memberName
        : undefined) ||
      row.recipient,
    channel: row.channel,
    template: row.template,
    recipient: row.recipient,
    subjectOrTitle: row.subject_or_title,
    preview: row.preview,
    status: row.status,
    providerMessageId: row.provider_message_id,
    metadata: row.metadata ?? undefined,
    createdAt: row.created_at,
  }));

  return {
    metrics: {
      totalMembers: members.length,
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
    raffles,
    members: membersWithDetails,
    payments: payments.slice(0, 25),
    messageLogs,
    webhookEventsCount: webhooksRes.count ?? 0,
  };
}

export async function getReminderTargets(
  audience: "all_active" | "past_due" | "all_members"
): Promise<{
  activeRaffle: Raffle;
  targets: Array<{
    member: Member;
    subscription: Subscription | null;
    plan: Plan;
    memberFolios: string[];
  }>;
}> {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    const activeRaffle = sandboxGetActiveRaffle();
    const targets = store.members
      .filter((m) => {
        const sub = store.subscriptions.find((s) => s.memberId === m.id);
        if (audience === "past_due") return sub?.status === "past_due";
        if (audience === "all_active") return sub?.status === "authorized";
        return true;
      })
      .map((member) => {
        const sub = store.subscriptions.find((s) => s.memberId === member.id) ?? null;
        const plan = sub ? sandboxGetPlanBySlug(sub.planSlug) : store.plans[0];
        const memberFolios = store.tickets
          .filter(
            (t) => t.memberId === member.id && t.raffleId === activeRaffle.id
          )
          .map((t) => t.folioCode);
        return { member, subscription: sub, plan, memberFolios };
      });
    return { activeRaffle, targets };
  }

  const overview = await getAdminOverview();
  const plans = await listPlans();
  const defaultPlan = plans[0];

  const targets = overview.members
    .filter((row) => {
      if (audience === "past_due") return row.subscription?.status === "past_due";
      if (audience === "all_active")
        return row.subscription?.status === "authorized";
      return true;
    })
    .map((row) => {
      const plan =
        (row.planSlug ? plans.find((p) => p.slug === row.planSlug) : null) ??
        defaultPlan;
      return {
        member: {
          id: row.id,
          fullName: row.fullName,
          email: row.email,
          phoneE164: row.phoneE164,
          kapsoBsuid: row.kapsoBsuid,
          referralCode: row.referralCode,
          referredBy: row.referredBy,
          notifyWhatsapp: row.notifyWhatsapp,
          notifyEmail: row.notifyEmail,
          createdAt: row.createdAt,
        },
        subscription: row.subscription,
        plan,
        memberFolios: row.activeFolios,
      };
    });

  return { activeRaffle: overview.activeRaffle, targets };
}
