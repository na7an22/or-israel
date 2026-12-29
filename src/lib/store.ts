import crypto from "crypto";
import { computeMpFee } from "@/lib/format";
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
  Referral,
  SponsorPerk,
  Subscription,
  SubscriptionStatus,
  Ticket,
  TicketSource,
  WebhookEventRecord,
  WinnerStory,
} from "@/lib/types";

export interface DemoStoreState {
  plans: Plan[];
  members: Member[];
  subscriptions: Subscription[];
  payments: Payment[];
  raffles: Raffle[];
  tickets: Ticket[];
  referrals: Referral[];
  sponsors: SponsorPerk[];
  winners: WinnerStory[];
  messageLogs: MessageLog[];
  webhookEvents: WebhookEventRecord[];
  nextFolioCounter: number;
}

const INITIAL_PLANS: Plan[] = [
  {
    id: "plan-or",
    slug: "or",
    name: "Socio Or",
    subtitle: "Aportación base mensual",
    mpPlanId: process.env.MERCADOPAGO_PLAN_OR_ID || null,
    amountMxn: 500,
    ticketsPerMonth: 1,
    isPremium: false,
    prizeLevel: "Premio mensual estándar",
    perks: [
      "1 folio automático cada mes en la Rifa del Mes",
      "Confirmación de folios por WhatsApp y correo",
      "Acceso a beneficios y descuentos comunitarios en Tecamachalco",
      "1 folio extra por cada amigo referido que se suscriba",
    ],
  },
  {
    id: "plan-tora",
    slug: "tora",
    name: "Socio Torá",
    subtitle: "Más popular en la comunidad",
    mpPlanId: process.env.MERCADOPAGO_PLAN_TORA_ID || null,
    amountMxn: 1000,
    ticketsPerMonth: 3,
    isPremium: false,
    prizeLevel: "Premio mensual estándar + bonos comunitarios",
    badge: "Más popular",
    perks: [
      "3 folios automáticos cada mes (mejor valor por folio)",
      "Acceso prioritario a rifas especiales de Jaguim",
      "1 folio extra por cada amigo referido que se suscriba",
      "Resumen mensual de impacto de Or Israel México",
    ],
  },
  {
    id: "plan-keter",
    slug: "keter",
    name: "Socio Kéter Premium",
    subtitle: "Nivel Premium con Upgrade",
    mpPlanId: process.env.MERCADOPAGO_PLAN_KETER_ID || null,
    amountMxn: 2000,
    ticketsPerMonth: 7,
    isPremium: true,
    prizeLevel: "Upgrade de premio Premium (modelo Ototo)",
    badge: "Upgrade Premium",
    perks: [
      "7 folios automáticos cada mes",
      "Upgrade de premio en meses seleccionados (ej. + Apple Watch Ultra o suite superior)",
      "Mención opcional en el tablero de socios de Or Israel",
      "Invitación a cenas y eventos especiales de socios",
    ],
  },
];

function createInitialState(): DemoStoreState {
  // Fecha de cierre futura respecto a la fecha actual del servidor (~14 días adelante, día 28)
  const activeCloseDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  activeCloseDate.setHours(20, 0, 0, 0);

  const members: Member[] = [
    {
      id: "mem-david",
      fullName: "David Levy",
      email: "david.levy@ejemplo.mx",
      phoneE164: "+525512345678",
      kapsoBsuid: "usr_88412",
      referralCode: "DAVID27",
      referredBy: null,
      notifyWhatsapp: true,
      notifyEmail: true,
      createdAt: "2026-09-05T15:20:00.000Z",
    },
    {
      id: "mem-isaac",
      fullName: "Isaac Smeke",
      email: "isaac.smeke@ejemplo.mx",
      phoneE164: "+525523456789",
      kapsoBsuid: "usr_88415",
      referralCode: "ISAAC27",
      referredBy: null,
      notifyWhatsapp: true,
      notifyEmail: true,
      createdAt: "2026-08-12T18:10:00.000Z",
    },
    {
      id: "mem-miriam",
      fullName: "Miriam Mizrahi",
      email: "miriam.mizrahi@ejemplo.mx",
      phoneE164: "+525534567890",
      kapsoBsuid: "usr_88421",
      referralCode: "MIRIAM27",
      referredBy: "mem-david",
      notifyWhatsapp: true,
      notifyEmail: true,
      createdAt: "2026-10-03T13:45:00.000Z",
    },
    {
      id: "mem-daniel",
      fullName: "Daniel Cohen",
      email: "daniel.cohen@ejemplo.mx",
      phoneE164: "+525545678901",
      kapsoBsuid: "usr_88430",
      referralCode: "DANIEL27",
      referredBy: "mem-david",
      notifyWhatsapp: true,
      notifyEmail: false,
      createdAt: "2026-11-01T16:00:00.000Z",
    },
    {
      id: "mem-raquel",
      fullName: "Raquel Dayan",
      email: "raquel.dayan@ejemplo.mx",
      phoneE164: "+525556789012",
      kapsoBsuid: "usr_88444",
      referralCode: "RAQUEL27",
      referredBy: "mem-isaac",
      notifyWhatsapp: true,
      notifyEmail: true,
      createdAt: "2026-10-18T11:30:00.000Z",
    },
    {
      id: "mem-jacobo",
      fullName: "Jacobo Harari",
      email: "jacobo.harari@ejemplo.mx",
      phoneE164: "+525567890123",
      kapsoBsuid: "usr_88459",
      referralCode: "JACOBO27",
      referredBy: null,
      notifyWhatsapp: true,
      notifyEmail: true,
      createdAt: "2026-09-22T19:05:00.000Z",
    },
  ];

  const subscriptions: Subscription[] = [
    {
      id: "sub-david",
      memberId: "mem-david",
      planId: "plan-tora",
      planSlug: "tora",
      mpPreapprovalId: "mp_pre_99101",
      mpInitPoint: "https://www.mercadopago.com.mx/subscriptions/checkout?preapproval_id=mp_pre_99101",
      status: "authorized",
      billingDay: 5,
      nextPaymentDate: "2027-02-05",
      createdAt: "2026-09-05T15:20:00.000Z",
    },
    {
      id: "sub-isaac",
      memberId: "mem-isaac",
      planId: "plan-keter",
      planSlug: "keter",
      mpPreapprovalId: "mp_pre_99102",
      mpInitPoint: "https://www.mercadopago.com.mx/subscriptions/checkout?preapproval_id=mp_pre_99102",
      status: "authorized",
      billingDay: 12,
      nextPaymentDate: "2027-02-12",
      createdAt: "2026-08-12T18:10:00.000Z",
    },
    {
      id: "sub-miriam",
      memberId: "mem-miriam",
      planId: "plan-or",
      planSlug: "or",
      mpPreapprovalId: "mp_pre_99103",
      mpInitPoint: "https://www.mercadopago.com.mx/subscriptions/checkout?preapproval_id=mp_pre_99103",
      status: "past_due",
      billingDay: 3,
      nextPaymentDate: "2027-01-03",
      createdAt: "2026-10-03T13:45:00.000Z",
    },
    {
      id: "sub-daniel",
      memberId: "mem-daniel",
      planId: "plan-tora",
      planSlug: "tora",
      mpPreapprovalId: "mp_pre_99104",
      mpInitPoint: "https://www.mercadopago.com.mx/subscriptions/checkout?preapproval_id=mp_pre_99104",
      status: "authorized",
      billingDay: 1,
      nextPaymentDate: "2027-02-01",
      createdAt: "2026-11-01T16:00:00.000Z",
    },
    {
      id: "sub-raquel",
      memberId: "mem-raquel",
      planId: "plan-keter",
      planSlug: "keter",
      mpPreapprovalId: "mp_pre_99105",
      mpInitPoint: "https://www.mercadopago.com.mx/subscriptions/checkout?preapproval_id=mp_pre_99105",
      status: "authorized",
      billingDay: 18,
      nextPaymentDate: "2027-02-18",
      createdAt: "2026-10-18T11:30:00.000Z",
    },
    {
      id: "sub-jacobo",
      memberId: "mem-jacobo",
      planId: "plan-or",
      planSlug: "or",
      mpPreapprovalId: "mp_pre_99106",
      mpInitPoint: "https://www.mercadopago.com.mx/subscriptions/checkout?preapproval_id=mp_pre_99106",
      status: "authorized",
      billingDay: 22,
      nextPaymentDate: "2027-02-22",
      createdAt: "2026-09-22T19:05:00.000Z",
    },
  ];

  const raffles: Raffle[] = [
    {
      id: "raf-2027-01",
      cycleYm: "2027-01",
      monthLabel: "Enero 2027",
      title: "Rifa de Lanzamiento · Tecnología Apple",
      description:
        "Participa automáticamente con tu membresía mensual mientras sostienes las tefilot diarias, desayunos de Shajarit y clases de Torá en Or Israel Tecamachalco.",
      standardPrize: "iPhone 16 Pro 256 GB o $28,000 MXN en efectivo",
      premiumPrize: "iPhone 16 Pro 256 GB + Apple Watch Ultra 2",
      estimatedValueMxn: 28000,
      sponsorName: "TechStore Comunidad & Familia Alazraki",
      sponsorCategory: "Tecnología",
      closesAt: activeCloseDate.toISOString(),
      status: "active",
      drawHash: null,
      drawSeed: null,
      winnerTicketId: null,
      winnerFolioCode: null,
      winnerMemberName: null,
      winnerPlanName: null,
      winnerGotPremiumUpgrade: false,
      drawnAt: null,
      impactSummary:
        "Este mes la recaudación cubre 30 días de desayunos tras Shajarit, mantenimiento del Bet Hamidrash y actividades del Irgún infantil.",
    },
    {
      id: "raf-2027-02",
      cycleYm: "2027-02",
      monthLabel: "Febrero 2027",
      title: "Escapada VTP de Descanso",
      description:
        "Un fin de semana para recargar energías en pareja con vuelos y hotel boutique incluidos.",
      standardPrize: "Viaje para 2 a Tulum o Cozumel (3 noches, topado $30,000 MXN)",
      premiumPrize: "Upgrade Suite Frente al Mar + vuelos flexibles ($45,000 MXN)",
      estimatedValueMxn: 30000,
      sponsorName: "Viajes Keren Tecamachalco",
      sponsorCategory: "Viajes",
      closesAt: "2027-02-28T20:00:00-06:00",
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
        "Fondos destinados a las seudot de Shabat, Purim comunitario y clases nocturnas de Torá.",
    },
    {
      id: "raf-2027-03",
      cycleYm: "2027-03",
      monthLabel: "Marzo 2027",
      title: "Judaica de Lujo Artesanal",
      description:
        "Artículos de Judaica certificados por sofer autorizado para el hogar y la tefilá diaria.",
      standardPrize: "Tefilín AAA + Talit de lujo y funda bordada a mano",
      premiumPrize: "Set Tefilín AAA + Copa de Kidush de plata 925",
      estimatedValueMxn: 26000,
      sponsorName: "Judaica Bet Or",
      sponsorCategory: "Judaica",
      closesAt: "2027-03-28T20:00:00-06:00",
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
        "Apoyo especial para la preparación comunitaria de Pésaj y becas de estudio.",
    },
    {
      id: "raf-2026-12",
      cycleYm: "2026-12",
      monthLabel: "Diciembre 2026",
      title: "Especial de Janucá · Joya con Causa",
      description: "Sorteo de cierre de año para socios de Or Israel México.",
      standardPrize: "Joya de diseño certificada ($30,000 MXN)",
      premiumPrize: "Pieza de alta joyería certificada ($45,000 MXN)",
      estimatedValueMxn: 30000,
      sponsorName: "Joyería Mizrahi Interlomas",
      sponsorCategory: "Joyería",
      closesAt: "2026-12-20T20:00:00-06:00",
      status: "drawn",
      drawHash:
        "8f4c12e9a7b3091f23c84d5e10ab44e79c11d02a6b73e91f84c20d5e67a81b32",
      drawSeed: "LOTERIA-2026-12-8492",
      winnerTicketId: "tkt-hist-1",
      winnerFolioCode: "#OI-0089",
      winnerMemberName: "Raquel Dayan",
      winnerPlanName: "Socio Kéter Premium",
      winnerGotPremiumUpgrade: true,
      drawnAt: "2026-12-20T20:15:00-06:00",
      impactSummary:
        "Se financiaron 4 seudot completas de Shabat, encendido comunitario de Janucá y el Irgún de invierno.",
    },
  ];

  const payments: Payment[] = [
    {
      id: "pay-david-01",
      subscriptionId: "sub-david",
      memberId: "mem-david",
      mpPaymentId: "mp_pay_77001",
      cycleYm: "2027-01",
      amountMxn: 1000,
      mpFeeMxn: computeMpFee(1000),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-12-26T14:02:00.000Z",
      createdAt: "2026-12-26T14:02:00.000Z",
    },
    {
      id: "pay-david-12",
      subscriptionId: "sub-david",
      memberId: "mem-david",
      mpPaymentId: "mp_pay_76001",
      cycleYm: "2026-12",
      amountMxn: 1000,
      mpFeeMxn: computeMpFee(1000),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-11-26T14:02:00.000Z",
      createdAt: "2026-11-26T14:02:00.000Z",
    },
    {
      id: "pay-david-11",
      subscriptionId: "sub-david",
      memberId: "mem-david",
      mpPaymentId: "mp_pay_75001",
      cycleYm: "2026-11",
      amountMxn: 1000,
      mpFeeMxn: computeMpFee(1000),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-10-26T14:02:00.000Z",
      createdAt: "2026-10-26T14:02:00.000Z",
    },
    {
      id: "pay-isaac-01",
      subscriptionId: "sub-isaac",
      memberId: "mem-isaac",
      mpPaymentId: "mp_pay_77002",
      cycleYm: "2027-01",
      amountMxn: 2000,
      mpFeeMxn: computeMpFee(2000),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-12-26T16:15:00.000Z",
      createdAt: "2026-12-26T16:15:00.000Z",
    },
    {
      id: "pay-miriam-01",
      subscriptionId: "sub-miriam",
      memberId: "mem-miriam",
      mpPaymentId: "mp_pay_77003",
      cycleYm: "2027-01",
      amountMxn: 500,
      mpFeeMxn: 0,
      status: "rejected",
      failureReason: "cc_rejected_insufficient_amount",
      retryCount: 1,
      paidAt: null,
      createdAt: "2026-12-27T09:10:00.000Z",
    },
    {
      id: "pay-miriam-12",
      subscriptionId: "sub-miriam",
      memberId: "mem-miriam",
      mpPaymentId: "mp_pay_76003",
      cycleYm: "2026-12",
      amountMxn: 500,
      mpFeeMxn: computeMpFee(500),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-11-27T09:10:00.000Z",
      createdAt: "2026-11-27T09:10:00.000Z",
    },
    {
      id: "pay-daniel-01",
      subscriptionId: "sub-daniel",
      memberId: "mem-daniel",
      mpPaymentId: "mp_pay_77004",
      cycleYm: "2027-01",
      amountMxn: 1000,
      mpFeeMxn: computeMpFee(1000),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-12-26T10:30:00.000Z",
      createdAt: "2026-12-26T10:30:00.000Z",
    },
    {
      id: "pay-raquel-01",
      subscriptionId: "sub-raquel",
      memberId: "mem-raquel",
      mpPaymentId: "mp_pay_77005",
      cycleYm: "2027-01",
      amountMxn: 2000,
      mpFeeMxn: computeMpFee(2000),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-12-27T11:45:00.000Z",
      createdAt: "2026-12-27T11:45:00.000Z",
    },
    {
      id: "pay-jacobo-01",
      subscriptionId: "sub-jacobo",
      memberId: "mem-jacobo",
      mpPaymentId: "mp_pay_77006",
      cycleYm: "2027-01",
      amountMxn: 500,
      mpFeeMxn: computeMpFee(500),
      status: "approved",
      retryCount: 0,
      paidAt: "2026-12-27T12:20:00.000Z",
      createdAt: "2026-12-27T12:20:00.000Z",
    },
  ];

  const tickets: Ticket[] = [
    // David Levy (Socio Torá: 3 + 1 referido = 4 folios activos)
    {
      id: "tkt-142",
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-david",
      paymentId: "pay-david-01",
      folioCode: "#OI-0142",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-12-26T14:02:10.000Z",
    },
    {
      id: "tkt-143",
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-david",
      paymentId: "pay-david-01",
      folioCode: "#OI-0143",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-12-26T14:02:11.000Z",
    },
    {
      id: "tkt-144",
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-david",
      paymentId: "pay-david-01",
      folioCode: "#OI-0144",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-12-26T14:02:12.000Z",
    },
    {
      id: "tkt-209",
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-david",
      paymentId: null,
      folioCode: "#OI-0209",
      source: "referral_bonus",
      isPremiumEligible: false,
      createdAt: "2026-12-26T15:00:00.000Z",
    },
    // Folios históricos de David (Diciembre 2026)
    {
      id: "tkt-hist-d1",
      raffleId: "raf-2026-12",
      cycleYm: "2026-12",
      memberId: "mem-david",
      paymentId: "pay-david-12",
      folioCode: "#OI-0061",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-11-26T14:02:10.000Z",
    },
    {
      id: "tkt-hist-d2",
      raffleId: "raf-2026-12",
      cycleYm: "2026-12",
      memberId: "mem-david",
      paymentId: "pay-david-12",
      folioCode: "#OI-0062",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-11-26T14:02:11.000Z",
    },
    {
      id: "tkt-hist-d3",
      raffleId: "raf-2026-12",
      cycleYm: "2026-12",
      memberId: "mem-david",
      paymentId: "pay-david-12",
      folioCode: "#OI-0063",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-11-26T14:02:12.000Z",
    },
    // Isaac Smeke (Socio Kéter Premium: 7 folios activos)
    ...Array.from({ length: 7 }, (_, i) => ({
      id: `tkt-isaac-${i + 1}`,
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-isaac",
      paymentId: "pay-isaac-01",
      folioCode: `#OI-${String(145 + i).padStart(4, "0")}`,
      source: "subscription" as TicketSource,
      isPremiumEligible: true,
      createdAt: "2026-12-26T16:15:10.000Z",
    })),
    // Daniel Cohen (Socio Torá: 3 folios)
    ...Array.from({ length: 3 }, (_, i) => ({
      id: `tkt-daniel-${i + 1}`,
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-daniel",
      paymentId: "pay-daniel-01",
      folioCode: `#OI-${String(152 + i).padStart(4, "0")}`,
      source: "subscription" as TicketSource,
      isPremiumEligible: false,
      createdAt: "2026-12-26T10:30:10.000Z",
    })),
    // Raquel Dayan (Socio Kéter Premium: 7 folios)
    ...Array.from({ length: 7 }, (_, i) => ({
      id: `tkt-raquel-${i + 1}`,
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-raquel",
      paymentId: "pay-raquel-01",
      folioCode: `#OI-${String(155 + i).padStart(4, "0")}`,
      source: "subscription" as TicketSource,
      isPremiumEligible: true,
      createdAt: "2026-12-27T11:45:10.000Z",
    })),
    // Jacobo Harari (Socio Or: 1 folio)
    {
      id: "tkt-jacobo-1",
      raffleId: "raf-2027-01",
      cycleYm: "2027-01",
      memberId: "mem-jacobo",
      paymentId: "pay-jacobo-01",
      folioCode: "#OI-0162",
      source: "subscription",
      isPremiumEligible: false,
      createdAt: "2026-12-27T12:20:10.000Z",
    },
    // Folio histórico ganador de Raquel en Dic 2026
    {
      id: "tkt-hist-1",
      raffleId: "raf-2026-12",
      cycleYm: "2026-12",
      memberId: "mem-raquel",
      paymentId: null,
      folioCode: "#OI-0089",
      source: "subscription",
      isPremiumEligible: true,
      createdAt: "2026-12-02T11:00:00.000Z",
    },
  ];

  const referrals: Referral[] = [
    {
      id: "ref-1",
      referrerMemberId: "mem-david",
      referredMemberId: "mem-daniel",
      referredName: "Daniel Cohen",
      cycleYm: "2027-01",
      status: "rewarded",
      bonusTicketFolio: "#OI-0209",
      createdAt: "2026-11-01T16:00:00.000Z",
    },
    {
      id: "ref-2",
      referrerMemberId: "mem-david",
      referredMemberId: "mem-miriam",
      referredName: "Miriam Mizrahi",
      cycleYm: "2026-12",
      status: "rewarded",
      bonusTicketFolio: "#OI-0074",
      createdAt: "2026-10-03T13:45:00.000Z",
    },
    {
      id: "ref-3",
      referrerMemberId: "mem-isaac",
      referredMemberId: "mem-raquel",
      referredName: "Raquel Dayan",
      cycleYm: "2026-12",
      status: "rewarded",
      bonusTicketFolio: "#OI-0081",
      createdAt: "2026-10-18T11:30:00.000Z",
    },
  ];

  const sponsors: SponsorPerk[] = [
    {
      id: "sp-1",
      businessName: "Bistró Kosher Tecamachalco",
      category: "Restaurante Kosher",
      perkTitle: "20% de descuento en cenas de domingo a jueves",
      perkDescription:
        "Válido presentando tu credencial digital de socio activo en /mi-cuenta. Aplica en platillos y bebidas sin alcohol.",
      discountCode: "ORISRAEL20",
      location: "Fuente de Tritones, Tecamachalco",
      validUntil: "2027-06-30",
      isFeatured: true,
    },
    {
      id: "sp-2",
      businessName: "Panadería & Jala L'Jaim",
      category: "Panadería Kosher",
      perkTitle: "Jalá tradicional de cortesía los viernes en compras mayores a $350",
      perkDescription:
        "Recoge tu pedido de Shabat con beneficio exclusivo para socios de Or Israel México.",
      discountCode: "SHABAT-OI",
      location: "Av. de los Bosques, Tecamachalco",
      validUntil: "2027-06-30",
      isFeatured: true,
    },
    {
      id: "sp-3",
      businessName: "Judaica Bet Or",
      category: "Judaica & Regalos",
      perkTitle: "15% en mezuzot, talitot y regalos de Bar/Bat Mitzvá",
      perkDescription:
        "Incluye revisión inicial con sofer certificado para socios activos del Club Or Israel.",
      discountCode: "BETOR15",
      location: "Interlomas / Tecamachalco",
      validUntil: "2027-12-31",
      isFeatured: false,
    },
    {
      id: "sp-4",
      businessName: "Viajes Keren",
      category: "Agencia de Viajes",
      perkTitle: "Upgrade de traslados o $1,500 MXN en paquetes familiares",
      perkDescription:
        "Beneficio válido en vuelos y hoteles nacionales e internacionales reservando con tu código de socio.",
      discountCode: "KEREN-SOCIO",
      location: "Bosques de las Lomas",
      validUntil: "2027-09-30",
      isFeatured: false,
    },
  ];

  const winners: WinnerStory[] = [
    {
      id: "win-1",
      cycleYm: "2026-12",
      monthLabel: "Diciembre 2026",
      winnerName: "Raquel Dayan",
      planName: "Socio Kéter Premium",
      folioCode: "#OI-0089",
      prizeWon: "Pieza de alta joyería certificada ($45,000 MXN · Upgrade Premium)",
      upgradedPremium: true,
      testimonial:
        "Me suscribí para apoyar los desayunos de Shajarit y el Irgún de los niños. Jamás imaginé ganar el premio con Upgrade Premium, ¡y todo fue súper transparente!",
      drawHashShort: "8f4c12e9...a81b32",
    },
    {
      id: "win-2",
      cycleYm: "2026-11",
      monthLabel: "Noviembre 2026",
      winnerName: "Moisés Sacal",
      planName: "Socio Torá",
      folioCode: "#OI-0041",
      prizeWon: "Viaje redondo a Nueva York para 2 + 3 noches de hotel",
      upgradedPremium: false,
      testimonial:
        "Cada mes recibo mis 3 folios por WhatsApp sin tener que acordarme de transferir. Ver que el shul crece y además ganar el viaje fue una bendición enorme.",
      drawHashShort: "3a91de40...72f90c",
    },
    {
      id: "win-3",
      cycleYm: "2026-10",
      monthLabel: "Octubre 2026",
      winnerName: "Esther Tawil",
      planName: "Socio Or",
      folioCode: "#OI-0018",
      prizeWon: "Tefilín AAA + Talit bordado de lujo (obsequio para Bar Mitzvá)",
      upgradedPremium: false,
      testimonial:
        "Con un solo folio de Socio Or ganamos el set justo antes del Bar Mitzvá de mi hijo. Or Israel siempre nos hace sentir en casa.",
      drawHashShort: "c710be52...1944ad",
    },
  ];

  const messageLogs: MessageLog[] = [
    {
      id: "msg-1",
      memberId: "mem-david",
      memberName: "David Levy",
      channel: "whatsapp",
      template: "monthly_folios",
      recipient: "+525512345678",
      subjectOrTitle: "Folios de Enero 2027 asignados",
      preview:
        "Shalom David! Tu aportación Socio Torá quedó aprobada. Tus folios de enero: #OI-0142, #OI-0143, #OI-0144 y #OI-0209 (referido).",
      status: "sandbox_logged",
      providerMessageId: "kapso_demo_1001",
      createdAt: "2026-12-26T14:02:15.000Z",
    },
    {
      id: "msg-2",
      memberId: "mem-david",
      memberName: "David Levy",
      channel: "email",
      template: "monthly_folios",
      recipient: "david.levy@ejemplo.mx",
      subjectOrTitle: "Recibo y tus 4 folios para la Rifa de Enero — Or Israel México",
      preview:
        "Gracias por sostener Or Israel México ($1,000 MXN). Folios confirmados: #OI-0142, #OI-0143, #OI-0144, #OI-0209.",
      status: "sandbox_logged",
      providerMessageId: "resend_demo_1002",
      createdAt: "2026-12-26T14:02:18.000Z",
    },
    {
      id: "msg-3",
      memberId: "mem-miriam",
      memberName: "Miriam Mizrahi",
      channel: "whatsapp",
      template: "payment_failed",
      recipient: "+525534567890",
      subjectOrTitle: "Recuperación de aportación mensual",
      preview:
        "Hola Miriam, tu banco rechazó el cargo de Socio Or ($500 MXN). Actualiza tu tarjeta en /mi-cuenta antes del cierre para activar tus folios.",
      status: "sandbox_logged",
      providerMessageId: "kapso_demo_1003",
      createdAt: "2026-12-27T09:11:00.000Z",
    },
  ];

  return {
    plans: INITIAL_PLANS,
    members,
    subscriptions,
    payments,
    raffles,
    tickets,
    referrals,
    sponsors,
    winners,
    messageLogs,
    webhookEvents: [],
    nextFolioCounter: 215,
  };
}

declare global {
  var __orIsraelStore: DemoStoreState | undefined;
}

export function getStore(): DemoStoreState {
  if (!globalThis.__orIsraelStore) {
    globalThis.__orIsraelStore = createInitialState();
  }
  return globalThis.__orIsraelStore;
}

export function getPlanBySlug(slug: PlanSlug): Plan {
  const store = getStore();
  const plan = store.plans.find((p) => p.slug === slug);
  if (!plan) {
    throw new Error(`Plan desconocido: ${slug}`);
  }
  return plan;
}

export function getActiveRaffle(): Raffle {
  const store = getStore();
  return (
    store.raffles.find((r) => r.status === "active") ?? store.raffles[0]
  );
}

export function findMemberByQuery(query: string): Member | undefined {
  const store = getStore();
  const normalized = query.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  return store.members.find(
    (m) =>
      m.id === query ||
      m.email.toLowerCase() === normalized ||
      m.referralCode.toLowerCase() === normalized ||
      (m.kapsoBsuid && m.kapsoBsuid.toLowerCase() === normalized) ||
      (digits.length >= 8 && m.phoneE164.replace(/\D/g, "").endsWith(digits.slice(-10)))
  );
}

export function generateReferralCode(fullName: string): string {
  const clean = fullName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 6);
  const suffix = Math.floor(10 + Math.random() * 89);
  return `${clean || "SOCIO"}${suffix}`;
}

export function allocateFolioCode(): string {
  const store = getStore();
  const code = `#OI-${String(store.nextFolioCounter).padStart(4, "0")}`;
  store.nextFolioCounter += 1;
  return code;
}

export function createOrUpdateMemberWithSubscription(params: {
  fullName: string;
  email: string;
  phoneE164: string;
  planSlug: PlanSlug;
  referralCode?: string;
  mpPreapprovalId: string;
  mpInitPoint: string;
  status?: SubscriptionStatus;
}): { member: Member; subscription: Subscription; plan: Plan; referrer?: Member } {
  const store = getStore();
  const plan = getPlanBySlug(params.planSlug);
  const normalizedEmail = params.email.trim().toLowerCase();

  let member = store.members.find(
    (m) => m.email.toLowerCase() === normalizedEmail
  );

  let referrer: Member | undefined;
  if (params.referralCode?.trim()) {
    const code = params.referralCode.trim().toUpperCase();
    referrer = store.members.find(
      (m) => m.referralCode.toUpperCase() === code && m.email.toLowerCase() !== normalizedEmail
    );
  }

  if (!member) {
    member = {
      id: `mem-${crypto.randomBytes(4).toString("hex")}`,
      fullName: params.fullName.trim(),
      email: normalizedEmail,
      phoneE164: params.phoneE164,
      kapsoBsuid: `usr_${Math.floor(90000 + Math.random() * 9999)}`,
      referralCode: generateReferralCode(params.fullName),
      referredBy: referrer?.id ?? null,
      notifyWhatsapp: true,
      notifyEmail: true,
      createdAt: new Date().toISOString(),
    };
    store.members.unshift(member);

    if (referrer) {
      const activeRaffle = getActiveRaffle();
      store.referrals.unshift({
        id: `ref-${crypto.randomBytes(4).toString("hex")}`,
        referrerMemberId: referrer.id,
        referredMemberId: member.id,
        referredName: member.fullName,
        cycleYm: activeRaffle.cycleYm,
        status: "pending",
        bonusTicketFolio: null,
        createdAt: new Date().toISOString(),
      });
    }
  } else {
    member.fullName = params.fullName.trim() || member.fullName;
    member.phoneE164 = params.phoneE164 || member.phoneE164;
  }

  const now = new Date();
  const billingDay = Math.min(28, Math.max(1, now.getDate()));
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, billingDay);

  let subscription = store.subscriptions.find((s) => s.memberId === member!.id);
  if (subscription) {
    subscription.planId = plan.id;
    subscription.planSlug = plan.slug;
    subscription.mpPreapprovalId = params.mpPreapprovalId;
    subscription.mpInitPoint = params.mpInitPoint;
    subscription.status = params.status ?? "pending";
    subscription.billingDay = billingDay;
    subscription.nextPaymentDate = nextMonth.toISOString().slice(0, 10);
  } else {
    subscription = {
      id: `sub-${crypto.randomBytes(4).toString("hex")}`,
      memberId: member.id,
      planId: plan.id,
      planSlug: plan.slug,
      mpPreapprovalId: params.mpPreapprovalId,
      mpInitPoint: params.mpInitPoint,
      status: params.status ?? "pending",
      billingDay,
      nextPaymentDate: nextMonth.toISOString().slice(0, 10),
      createdAt: now.toISOString(),
    };
    store.subscriptions.unshift(subscription);
  }

  return { member, subscription, plan, referrer };
}

export function recordWebhookIdempotency(params: {
  provider: "mercadopago" | "kapso" | "resend";
  externalEventId: string;
  eventType: string;
  rawPayload: string;
}): { alreadyProcessed: boolean; record: WebhookEventRecord } {
  const store = getStore();
  const existing = store.webhookEvents.find(
    (e) =>
      e.provider === params.provider &&
      e.externalEventId === params.externalEventId
  );
  if (existing) {
    return { alreadyProcessed: true, record: existing };
  }

  const record: WebhookEventRecord = {
    id: `wh-${crypto.randomBytes(4).toString("hex")}`,
    provider: params.provider,
    externalEventId: params.externalEventId,
    eventType: params.eventType,
    payloadHash: crypto
      .createHash("sha256")
      .update(params.rawPayload)
      .digest("hex"),
    status: "processed",
    processedAt: new Date().toISOString(),
  };
  store.webhookEvents.unshift(record);
  return { alreadyProcessed: false, record };
}

export function recordApprovedPaymentAndIssueTickets(params: {
  subscriptionId: string;
  mpPaymentId: string;
  amountMxn?: number;
}): {
  payment: Payment;
  tickets: Ticket[];
  referralBonusTickets: { member: Member; ticket: Ticket }[];
  member: Member;
  plan: Plan;
  raffle: Raffle;
  isFirstPayment: boolean;
} {
  const store = getStore();
  const subscription = store.subscriptions.find(
    (s) =>
      s.id === params.subscriptionId ||
      s.mpPreapprovalId === params.subscriptionId
  );
  if (!subscription) {
    throw new Error(`Suscripción no encontrada: ${params.subscriptionId}`);
  }

  const member = store.members.find((m) => m.id === subscription.memberId);
  if (!member) {
    throw new Error("Socio no encontrado para la suscripción");
  }

  const plan = getPlanBySlug(subscription.planSlug);
  const raffle = getActiveRaffle();

  const existingPayment = store.payments.find(
    (p) => p.mpPaymentId === params.mpPaymentId
  );
  if (existingPayment) {
    const existingTickets = store.tickets.filter(
      (t) => t.paymentId === existingPayment.id
    );
    return {
      payment: existingPayment,
      tickets: existingTickets,
      referralBonusTickets: [],
      member,
      plan,
      raffle,
      isFirstPayment: false,
    };
  }

  const priorApproved = store.payments.filter(
    (p) => p.memberId === member.id && p.status === "approved"
  );
  const isFirstPayment = priorApproved.length === 0;

  const amount = params.amountMxn ?? plan.amountMxn;
  const nowIso = new Date().toISOString();

  const payment: Payment = {
    id: `pay-${crypto.randomBytes(4).toString("hex")}`,
    subscriptionId: subscription.id,
    memberId: member.id,
    mpPaymentId: params.mpPaymentId,
    cycleYm: raffle.cycleYm,
    amountMxn: amount,
    mpFeeMxn: computeMpFee(amount),
    status: "approved",
    retryCount: 0,
    paidAt: nowIso,
    createdAt: nowIso,
  };
  store.payments.unshift(payment);

  subscription.status = "authorized";

  const issuedTickets: Ticket[] = [];
  for (let i = 0; i < plan.ticketsPerMonth; i += 1) {
    const ticket: Ticket = {
      id: `tkt-${crypto.randomBytes(4).toString("hex")}`,
      raffleId: raffle.id,
      cycleYm: raffle.cycleYm,
      memberId: member.id,
      paymentId: payment.id,
      folioCode: allocateFolioCode(),
      source: "subscription",
      isPremiumEligible: plan.isPremium,
      createdAt: nowIso,
    };
    store.tickets.unshift(ticket);
    issuedTickets.push(ticket);
  }

  // Bono de referido (+1 folio al referente y +1 folio al nuevo socio en su primer cobro aprobado)
  const referralBonusTickets: { member: Member; ticket: Ticket }[] = [];
  const pendingRef = store.referrals.find(
    (r) => r.referredMemberId === member.id && r.status === "pending"
  );
  if (pendingRef) {
    const referrer = store.members.find(
      (m) => m.id === pendingRef.referrerMemberId
    );
    if (referrer) {
      const referrerSub = store.subscriptions.find(
        (s) => s.memberId === referrer.id
      );
      const referrerPlan = referrerSub
        ? getPlanBySlug(referrerSub.planSlug)
        : null;
      const bonusForReferrer: Ticket = {
        id: `tkt-${crypto.randomBytes(4).toString("hex")}`,
        raffleId: raffle.id,
        cycleYm: raffle.cycleYm,
        memberId: referrer.id,
        paymentId: null,
        folioCode: allocateFolioCode(),
        source: "referral_bonus",
        isPremiumEligible: Boolean(referrerPlan?.isPremium),
        createdAt: nowIso,
      };
      store.tickets.unshift(bonusForReferrer);
      referralBonusTickets.push({ member: referrer, ticket: bonusForReferrer });

      const bonusForNewMember: Ticket = {
        id: `tkt-${crypto.randomBytes(4).toString("hex")}`,
        raffleId: raffle.id,
        cycleYm: raffle.cycleYm,
        memberId: member.id,
        paymentId: null,
        folioCode: allocateFolioCode(),
        source: "referral_bonus",
        isPremiumEligible: plan.isPremium,
        createdAt: nowIso,
      };
      store.tickets.unshift(bonusForNewMember);
      issuedTickets.push(bonusForNewMember);

      pendingRef.status = "rewarded";
      pendingRef.bonusTicketFolio = bonusForReferrer.folioCode;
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

export function recordRejectedPayment(params: {
  subscriptionId: string;
  mpPaymentId: string;
  failureReason?: string;
}): { payment: Payment; member: Member; plan: Plan } {
  const store = getStore();
  const subscription = store.subscriptions.find(
    (s) =>
      s.id === params.subscriptionId ||
      s.mpPreapprovalId === params.subscriptionId
  );
  if (!subscription) {
    throw new Error(`Suscripción no encontrada: ${params.subscriptionId}`);
  }
  const member = store.members.find((m) => m.id === subscription.memberId);
  if (!member) {
    throw new Error("Socio no encontrado");
  }
  const plan = getPlanBySlug(subscription.planSlug);
  const raffle = getActiveRaffle();
  const nowIso = new Date().toISOString();

  subscription.status = "past_due";

  const payment: Payment = {
    id: `pay-${crypto.randomBytes(4).toString("hex")}`,
    subscriptionId: subscription.id,
    memberId: member.id,
    mpPaymentId: params.mpPaymentId,
    cycleYm: raffle.cycleYm,
    amountMxn: plan.amountMxn,
    mpFeeMxn: 0,
    status: "rejected",
    failureReason: params.failureReason || "cc_rejected_other_reason",
    retryCount: 1,
    paidAt: null,
    createdAt: nowIso,
  };
  store.payments.unshift(payment);

  return { payment, member, plan };
}

export function appendMessageLog(entry: {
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
}): MessageLog {
  const store = getStore();
  const log: MessageLog = {
    id: `msg-${crypto.randomBytes(4).toString("hex")}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  store.messageLogs.unshift(log);
  return log;
}

export function computeRosterHash(raffleId: string): {
  eligibleTickets: Ticket[];
  rosterHash: string;
} {
  const store = getStore();
  const eligibleTickets = store.tickets
    .filter((t) => t.raffleId === raffleId)
    .sort((a, b) => a.folioCode.localeCompare(b.folioCode));

  const canonical = eligibleTickets
    .map((t) => `${t.folioCode}:${t.memberId}:${t.isPremiumEligible ? "P" : "S"}`)
    .join("|");

  const rosterHash = crypto
    .createHash("sha256")
    .update(`${raffleId}|${canonical}`)
    .digest("hex");

  return { eligibleTickets, rosterHash };
}

export function executeAuditableDraw(params: {
  raffleId: string;
  seed?: string;
}): {
  raffle: Raffle;
  winnerTicket: Ticket;
  winnerMember: Member;
  winnerPlan: Plan;
  eligibleCount: number;
  prizeAwarded: string;
} {
  const store = getStore();
  const raffle = store.raffles.find((r) => r.id === params.raffleId);
  if (!raffle) {
    throw new Error("Rifa no encontrada");
  }

  const { eligibleTickets, rosterHash } = computeRosterHash(raffle.id);
  if (eligibleTickets.length === 0) {
    throw new Error("No hay folios elegibles para ejecutar este sorteo");
  }

  const drawSeed =
    params.seed?.trim() ||
    `OR-ISRAEL-${raffle.cycleYm}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const combinedDigest = crypto
    .createHash("sha256")
    .update(`${rosterHash}|${drawSeed}`)
    .digest("hex");

  // Selección determinista y verificable usando los primeros 8 bytes del SHA-256
  const numericValue = BigInt(`0x${combinedDigest.slice(0, 16)}`);
  const winnerIndex = Number(numericValue % BigInt(eligibleTickets.length));
  const winnerTicket = eligibleTickets[winnerIndex];

  const winnerMember = store.members.find(
    (m) => m.id === winnerTicket.memberId
  );
  if (!winnerMember) {
    throw new Error("Socio ganador no encontrado");
  }

  const winnerSub = store.subscriptions.find(
    (s) => s.memberId === winnerMember.id
  );
  const winnerPlan = getPlanBySlug(winnerSub?.planSlug ?? "or");
  const prizeAwarded = winnerTicket.isPremiumEligible
    ? raffle.premiumPrize
    : raffle.standardPrize;

  raffle.status = "drawn";
  raffle.drawSeed = drawSeed;
  raffle.drawHash = combinedDigest;
  raffle.winnerTicketId = winnerTicket.id;
  raffle.winnerFolioCode = winnerTicket.folioCode;
  raffle.winnerMemberName = winnerMember.fullName;
  raffle.winnerPlanName = winnerPlan.name;
  raffle.winnerGotPremiumUpgrade = winnerTicket.isPremiumEligible;
  raffle.drawnAt = new Date().toISOString();

  // Agregar al muro de ganadores si no existe
  const existingStory = store.winners.find((w) => w.cycleYm === raffle.cycleYm);
  if (!existingStory) {
    store.winners.unshift({
      id: `win-${crypto.randomBytes(4).toString("hex")}`,
      cycleYm: raffle.cycleYm,
      monthLabel: raffle.monthLabel,
      winnerName: winnerMember.fullName,
      planName: winnerPlan.name,
      folioCode: winnerTicket.folioCode,
      prizeWon: winnerTicket.isPremiumEligible
        ? `${raffle.premiumPrize} (Upgrade Premium)`
        : raffle.standardPrize,
      upgradedPremium: winnerTicket.isPremiumEligible,
      testimonial:
        "Ganador seleccionado mediante sorteo auditable SHA-256 en el panel oficial del comité de Or Israel México.",
      drawHashShort: `${combinedDigest.slice(0, 8)}...${combinedDigest.slice(-6)}`,
    });
  }

  return {
    raffle,
    winnerTicket,
    winnerMember,
    winnerPlan,
    eligibleCount: eligibleTickets.length,
    prizeAwarded,
  };
}
