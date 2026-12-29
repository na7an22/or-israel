"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Coffee,
  Copy,
  Crown,
  Flame,
  Gift,
  HeartHandshake,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CountdownTimer } from "@/components/CountdownTimer";
import {
  AnimatedCounter,
  AnimatedProgressBar,
  EDITORIAL_EASE,
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/motion-primitives";
import { SubscriptionModal } from "@/components/SubscriptionModal";
import { formatDateEs, formatMxn } from "@/lib/format";
import type {
  IntegrationStatus,
  Plan,
  Raffle,
  SponsorPerk,
  WinnerStory,
} from "@/lib/types";

interface LandingData {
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
  integrations: IntegrationStatus;
}

const COMMUNITY_PILLARS = [
  {
    icon: Flame,
    title: "Tefilot Diarias",
    description:
      "Minyanim puntuales de Shajarit, Minjá y Arvit todos los días del año en el corazón de Tecamachalco.",
    metric: "3 minyanim diarios",
  },
  {
    icon: Coffee,
    title: "Desayunos de Shajarit",
    description:
      "Café caliente, pan fresco y desayuno kosher cada mañana después de la tefilá para fortalecer la unión del shul.",
    metric: "+420 desayunos/mes",
  },
  {
    icon: BookOpen,
    title: "Clases de Torá",
    description:
      "Shiurim diarios y semanales de Halajá, Parashá, Guemará y crecimiento personal para hombres, mujeres y jóvenes.",
    metric: "14 clases/semana",
  },
  {
    icon: Users,
    title: "Irgún Infantil",
    description:
      "Espacio alegre, seguro y educativo en Shabat y Jaguim para que nuestros niños amen el shul desde pequeños.",
    metric: "+65 niños activos",
  },
  {
    icon: HeartHandshake,
    title: "Seudot de Shabat",
    description:
      "Kidushim, Seudá Shlishit y comidas comunitarias abiertas para recibir a familias, invitados y vecinos.",
    metric: "52 Shabatot al año",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: "01",
    title: "Elige tu nivel de Socio",
    detail:
      "Suscripción mensual automática en MXN vía Mercado Pago, sin plazos forzosos.",
  },
  {
    num: "02",
    title: "Recibe tus folios al instante",
    detail:
      "Cada mes generamos tus folios #OI-XXXX por WhatsApp, correo y en tu portal.",
  },
  {
    num: "03",
    title: "Sostén el shul y participa",
    detail:
      "Tu aportación impulsa Or Israel y entra al sorteo mensual auditable SHA-256.",
  },
];

const TRANSPARENCY_STEPS = [
  {
    step: "01",
    title: "Folios automáticos verificados",
    description:
      "Solo los cobros aprobados en Mercado Pago del ciclo mensual generan folios únicos (#OI-XXXX) enviados al instante por WhatsApp y correo.",
  },
  {
    step: "02",
    title: "Padrón congelado 2 horas antes",
    description:
      "Antes del cierre del sorteo se congela la lista completa de folios participantes y se genera una huella criptográfica SHA-256 pública.",
  },
  {
    step: "03",
    title: "Sorteo auditable en vivo",
    description:
      "El comité ejecuta el sorteo con semilla verificable (p. ej. últimos dígitos de Lotería Nacional o semilla pública auditable) frente a la comunidad.",
  },
  {
    step: "04",
    title: "Entrega directa en Or Israel",
    description:
      "El ganador elige su premio físico o equivalente en efectivo (cuando aplica) y publicamos el resumen de impacto mensual del shul.",
  },
];

const FAQS = [
  {
    q: "¿Cómo se realizan los cobros mensuales y puedo cancelar cuando quiera?",
    a: "Los cobros se procesan de forma automática cada mes en pesos mexicanos (MXN) mediante Mercado Pago México con tarjeta de crédito, débito o saldo. No hay plazos forzosos: puedes pausar o cancelar tu membresía en cualquier momento.",
  },
  {
    q: "¿Cómo funciona el Upgrade Premium de Socio Kéter (modelo Ototo)?",
    a: "Los socios Kéter Premium ($2,000 MXN/mes) reciben 7 folios cada mes y, si su folio resulta ganador, acceden automáticamente a la versión mejorada del premio del mes (por ejemplo, iPhone 16 Pro + Apple Watch Ultra 2 o suite superior de viaje).",
  },
  {
    q: "¿Cuándo recibo mis folios de la rifa mensual?",
    a: "En cuanto Mercado Pago confirma tu aportación del mes, nuestro sistema emite automáticamente tus folios #OI-XXXX y te los envía por WhatsApp (Kapso) y correo (Resend), además de mostrarlos siempre en /mi-cuenta.",
  },
  {
    q: "¿Cómo gano folios extra con el programa de referidos?",
    a: "En tu portal /mi-cuenta tienes tu enlace y código único. Cuando un amigo se suscribe con tu código y se aprueba su primer pago mensual, ambos reciben automáticamente 1 folio extra para la rifa de ese mes.",
  },
  {
    q: "¿Envían mensajes o recordatorios en Shabat o Jaguim?",
    a: "Nunca. Nuestra plataforma cuenta con una Guardia Halájica automática para CDMX que pausa todos los avisos proactivos por WhatsApp y correo desde antes del encendido de velas hasta después de Havdalá.",
  },
  {
    q: "Tengo un negocio o restaurante kosher, ¿cómo puedo patrocinar?",
    a: "Los comercios comunitarios pueden patrocinar total o parcialmente el premio del mes u ofrecer un descuento exclusivo en nuestra sección de Beneficios. Escríbenos directo en el botón de Asistente IA y el comité te contactará hoy mismo.",
  },
];

export function LandingPageClient({ initialData }: { initialData: LandingData }) {
  const [data, setData] = useState<LandingData>(initialData);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [referralCode, setReferralCode] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) setReferralCode(ref.toUpperCase());

    const planParam = params.get("plan");
    if (planParam) {
      const matched = initialData.plans.find((p) => p.slug === planParam);
      if (matched) setSelectedPlan(matched);
    }
  }, [initialData.plans]);

  async function refreshOverview() {
    try {
      const res = await fetch("/api/public/overview", { cache: "no-store" });
      if (res.ok) {
        const fresh = await res.json();
        setData(fresh);
      }
    } catch {
      // mantener datos actuales
    }
  }

  function handleCopyDiscount(code: string) {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  const { activeRaffle, plans, sponsors, winners, stats, upcomingRaffles } =
    data;

  const cycleProgressPercent = useMemo(() => {
    const msLeft = Math.max(
      0,
      new Date(activeRaffle.closesAt).getTime() - Date.now()
    );
    const daysLeft = msLeft / (1000 * 60 * 60 * 24);
    const raw = Math.round(((30 - Math.min(30, daysLeft)) / 30) * 100);
    return Math.max(22, Math.min(94, raw));
  }, [activeRaffle.closesAt]);

  return (
    <div className="overflow-x-clip">
      {/* HERO SECTION */}
      <section className="bg-or-hero relative overflow-hidden text-[#FAF8F3]">
        {/* Ambient architectural light orbs */}
        <div
          aria-hidden="true"
          className="hero-orb-gold pointer-events-none absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full blur-3xl"
        />
        <div
          aria-hidden="true"
          className="hero-orb-navy pointer-events-none absolute -bottom-32 -left-24 h-[420px] w-[420px] rounded-full blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D8B76A]/35 to-transparent"
        />

        <div className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Hero Editorial Copy */}
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                hidden: {},
                visible: {
                  transition: { staggerChildren: 0.08, delayChildren: 0.05 },
                },
              }}
              className="lg:col-span-7"
            >
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.55, ease: EDITORIAL_EASE },
                  },
                }}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#D8B76A]/30 bg-white/[0.04] px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#E2C57C]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#D8B76A]" />
                <span>Or Israel México · Tecamachalco</span>
              </motion.div>

              <motion.h1
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.7, ease: EDITORIAL_EASE },
                  },
                }}
                className="font-serif-editorial mt-7 text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-[#FAF8F3] sm:text-5xl lg:text-[60px]"
              >
                Sostén tu shul cada mes y participa en la{" "}
                <span className="text-champagne-shimmer italic">
                  Rifa del Mes
                </span>
              </motion.h1>

              <motion.p
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.65, ease: EDITORIAL_EASE },
                  },
                }}
                className="mt-6 max-w-xl text-base leading-relaxed text-slate-300/90 sm:text-[17px]"
              >
                Tu suscripción mensual en{" "}
                <span className="font-medium text-white">Or Israel México</span>{" "}
                financia las tefilot diarias, desayunos de Shajarit, clases de
                Torá, el Irgún infantil y las seudot de Shabat — asignándote
                folios automáticos cada mes.
              </motion.p>

              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 14 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.6, ease: EDITORIAL_EASE },
                  },
                }}
                className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <motion.a
                  href="#planes"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#D8B76A] px-7 py-3.5 text-sm font-semibold text-[#06101E] shadow-[0_12px_30px_-10px_rgba(216,183,106,0.45)] transition-colors hover:bg-[#E5C983]"
                >
                  Hacerme Socio Ahora
                  <ArrowRight className="h-4 w-4" />
                </motion.a>
                <Link
                  href="/mi-cuenta"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.16] bg-white/[0.04] px-6 py-3.5 text-sm font-medium text-[#FAF8F3] backdrop-blur-sm transition-colors hover:border-white/30 hover:bg-white/[0.08]"
                >
                  Ya soy socio · Ver mis folios
                </Link>
              </motion.div>

              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 14 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.6, ease: EDITORIAL_EASE },
                  },
                }}
                className="mt-12 grid grid-cols-3 gap-6 border-t border-white/[0.1] pt-7 sm:max-w-lg"
              >
                <div>
                  <div className="font-serif-editorial text-3xl font-medium text-[#FAF8F3]">
                    <AnimatedCounter
                      value={stats.activeMembersCount}
                      suffix="+"
                    />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Socios activos hoy
                  </div>
                </div>
                <div>
                  <div className="font-serif-editorial text-3xl font-medium text-[#E2C57C]">
                    <AnimatedCounter value={stats.activeTicketsCount} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Folios en juego este mes
                  </div>
                </div>
                <div>
                  <div className="font-serif-editorial text-3xl font-medium text-[#FAF8F3]">
                    <AnimatedCounter value={100} suffix="%" />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Sorteo auditable SHA-256
                  </div>
                </div>
              </motion.div>
            </motion.div>

            {/* Hero Prize Showcase Card */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.16, ease: EDITORIAL_EASE }}
              className="lg:col-span-5"
            >
              <div className="relative overflow-hidden rounded-[28px] border border-white/[0.12] bg-white/[0.045] p-6 shadow-[0_32px_70px_-24px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#D8B76A]/60 to-transparent"
                />

                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-emerald-300">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Rifa Activa · {activeRaffle.monthLabel}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Cierra {formatDateEs(activeRaffle.closesAt)}
                  </span>
                </div>

                <h2 className="font-serif-editorial mt-5 text-2xl font-normal leading-snug tracking-tight text-white sm:text-[28px]">
                  {activeRaffle.standardPrize}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {activeRaffle.title} · Valor de referencia{" "}
                  <span className="text-slate-200">
                    {formatMxn(activeRaffle.estimatedValueMxn)} MXN
                  </span>
                </p>

                {/* Upgrade Kéter Premium Callout */}
                <div className="mt-6 rounded-2xl border border-[#D8B76A]/30 bg-gradient-to-br from-[#D8B76A]/[0.12] to-transparent p-4">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E2C57C]">
                    <Crown className="h-3.5 w-3.5" />
                    Upgrade Socio Kéter Premium
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[#FAF8F3]">
                    {activeRaffle.premiumPrize}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300/80">
                    Si ganas siendo Socio Kéter ($2,000/mes), tu premio sube
                    automáticamente a la edición Premium.
                  </p>
                </div>

                {/* Animated Cycle Progress */}
                <div className="mt-6">
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="uppercase tracking-[0.14em] text-slate-400">
                      Avance del ciclo mensual
                    </span>
                    <span className="font-mono-code text-[#E2C57C]">
                      {stats.activeTicketsCount} folios emitidos
                    </span>
                  </div>
                  <AnimatedProgressBar percent={cycleProgressPercent} />
                </div>

                <div className="mt-6">
                  <div className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                    Cuenta regresiva para el cierre
                  </div>
                  <CountdownTimer closesAt={activeRaffle.closesAt} />
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/[0.1] pt-5 text-xs">
                  <span className="text-slate-400">
                    Patrocina:{" "}
                    <strong className="font-medium text-slate-200">
                      {activeRaffle.sponsorName}
                    </strong>
                  </span>
                  <motion.button
                    type="button"
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSelectedPlan(plans[1] ?? plans[0])}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#E2C57C] transition hover:text-[#F2DBA1]"
                  >
                    Participar
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* IMPACTO COMUNITARIO */}
      <section
        id="impacto"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28"
      >
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7426]">
            <HeartHandshake className="h-3.5 w-3.5" />
            Impacto Comunitario
          </span>
          <h2 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-5xl">
            Lo que sostiene tu membresía en{" "}
            <span className="italic">Or Israel</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#5C6675] sm:text-base">
            Cada aportación mensual mantiene viva nuestra casa de tefilá y
            estudio en Tecamachalco con puertas abiertas todo el año.
          </p>
        </Reveal>

        <StaggerGroup className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {COMMUNITY_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                  className="group flex h-full flex-col rounded-[22px] border border-[#09172A]/[0.08] bg-white p-6 transition-colors duration-300 hover:border-[#C49B45]/50 hover:shadow-[0_18px_40px_-24px_rgba(9,23,42,0.18)]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#09172A]/[0.08] bg-[#F8F6F1] text-[#09172A] transition-colors duration-300 group-hover:border-[#C49B45]/40 group-hover:bg-[#09172A] group-hover:text-[#E2C57C]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-serif-editorial mt-5 text-xl font-medium text-[#09172A]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 flex-1 text-xs leading-relaxed text-[#5C6675]">
                    {item.description}
                  </p>
                  <div className="mt-5 border-t border-[#09172A]/[0.07] pt-3.5 text-[11px] font-medium tracking-wide text-[#9A7426]">
                    {item.metric}
                  </div>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </section>

      {/* CÓMO FUNCIONA + PLANES DE SUSCRIPCIÓN */}
      <section
        id="planes"
        className="border-y border-[#09172A]/[0.07] bg-white py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7426]">
              <Ticket className="h-3.5 w-3.5" />
              Club de Socios · Mercado Pago México
            </span>
            <h2 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-5xl">
              Elige tu nivel de{" "}
              <span className="italic">Socio Or Israel</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5C6675] sm:text-base">
              Recibe tus folios automáticamente por WhatsApp y correo cada mes.
              Sin filas, sin transferencias manuales y con referidos que suman
              folios extra.
            </p>
            {referralCode && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-4 py-1.5 text-xs font-medium text-emerald-900">
                <Gift className="h-3.5 w-3.5 text-emerald-700" />
                Código de referido activo:{" "}
                <span className="font-mono-code font-semibold">
                  {referralCode}
                </span>{" "}
                (+1 folio extra al suscribirte)
              </div>
            )}
          </Reveal>

          {/* Cómo Funciona — 3-step editorial strip */}
          <StaggerGroup className="mt-12 grid gap-6 border-y border-[#09172A]/[0.07] py-8 md:grid-cols-3 md:gap-10">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <StaggerItem key={step.num} className="flex items-start gap-4">
                <span className="font-serif-editorial text-2xl font-normal italic text-[#C49B45]">
                  {step.num}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#09172A]">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C6675]">
                    {step.detail}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>

          {/* 3 Membership Tiers */}
          <StaggerGroup className="mt-14 grid gap-6 lg:grid-cols-3 lg:items-stretch">
            {plans.map((plan) => {
              const isHighlighted = plan.slug === "tora";
              const isPremium = plan.isPremium;
              return (
                <StaggerItem key={plan.id} className="flex">
                  <motion.div
                    whileHover={{ y: -5 }}
                    transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                    className={`relative flex w-full flex-col rounded-[28px] p-8 transition-shadow duration-300 ${
                      isPremium
                        ? "border border-[#D8B76A]/45 bg-[#09172A] text-[#FAF8F3] shadow-[0_28px_60px_-24px_rgba(9,23,42,0.5)]"
                        : isHighlighted
                          ? "border border-[#09172A]/25 bg-[#FAF8F3] shadow-[0_22px_50px_-28px_rgba(9,23,42,0.2)]"
                          : "border border-[#09172A]/[0.09] bg-white hover:shadow-[0_18px_40px_-26px_rgba(9,23,42,0.14)]"
                    }`}
                  >
                    {isPremium && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#D8B76A]/75 to-transparent"
                      />
                    )}

                    <div className="flex min-h-[26px] items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                          isPremium ? "text-[#D8B76A]" : "text-[#808B9A]"
                        }`}
                      >
                        Nivel {plan.slug === "or" ? "01" : plan.slug === "tora" ? "02" : "03"}
                      </span>
                      {plan.badge && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                            isPremium
                              ? "border border-[#D8B76A]/40 bg-[#D8B76A]/15 text-[#E2C57C]"
                              : "bg-[#09172A] text-[#FAF8F3]"
                          }`}
                        >
                          {isPremium ? (
                            <Crown className="h-3 w-3" />
                          ) : (
                            <Sparkles className="h-3 w-3 text-[#D8B76A]" />
                          )}
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div className="mt-4">
                      <h3
                        className={`font-serif-editorial text-2xl font-medium tracking-tight ${
                          isPremium ? "text-white" : "text-[#09172A]"
                        }`}
                      >
                        {plan.name}
                      </h3>
                      <p
                        className={`mt-1 text-xs ${
                          isPremium ? "text-slate-400" : "text-[#647080]"
                        }`}
                      >
                        {plan.subtitle}
                      </p>
                    </div>

                    <div className="mt-7 flex items-baseline gap-1.5">
                      <span
                        className={`font-serif-editorial text-5xl font-normal tracking-tight ${
                          isPremium ? "text-[#E2C57C]" : "text-[#09172A]"
                        }`}
                      >
                        {formatMxn(plan.amountMxn)}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isPremium ? "text-slate-400" : "text-[#647080]"
                        }`}
                      >
                        MXN / mes
                      </span>
                    </div>

                    <div
                      className={`mt-5 inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                        isPremium
                          ? "border border-white/[0.1] bg-white/[0.06] text-[#E2C57C]"
                          : "border border-[#09172A]/[0.08] bg-white text-[#09172A]"
                      }`}
                    >
                      <Ticket className="h-3.5 w-3.5" />
                      {plan.ticketsPerMonth}{" "}
                      {plan.ticketsPerMonth === 1
                        ? "folio automático al mes"
                        : "folios automáticos al mes"}
                    </div>

                    <p
                      className={`mt-4 border-b pb-5 text-xs font-medium ${
                        isPremium
                          ? "border-white/[0.1] text-emerald-300"
                          : "border-[#09172A]/[0.08] text-[#4D596A]"
                      }`}
                    >
                      {plan.prizeLevel}
                    </p>

                    <ul className="mt-6 flex-1 space-y-3 text-sm">
                      {plan.perks.map((perk) => (
                        <li key={perk} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isPremium ? "text-[#D8B76A]" : "text-[#9A7426]"
                            }`}
                          />
                          <span
                            className={`text-[13px] leading-relaxed ${
                              isPremium ? "text-slate-300" : "text-[#4D596A]"
                            }`}
                          >
                            {perk}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setSelectedPlan(plan)}
                      className={`mt-8 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold transition-colors ${
                        isPremium
                          ? "bg-[#D8B76A] text-[#06101E] hover:bg-[#E5C983]"
                          : "bg-[#09172A] text-[#FAF8F3] hover:bg-[#132946]"
                      }`}
                    >
                      Suscribirme a {plan.name}
                      <ArrowRight className="h-4 w-4" />
                    </motion.button>
                  </motion.div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>

          {/* Próximas Rifas Programadas */}
          {upcomingRaffles.length > 0 && (
            <Reveal delay={0.08} className="mt-16">
              <div className="rounded-[24px] border border-[#09172A]/[0.08] bg-[#F8F6F1] p-7 sm:p-9">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A7426]">
                      <Calendar className="h-3.5 w-3.5" />
                      Calendario
                    </span>
                    <h3 className="font-serif-editorial mt-1.5 text-2xl font-normal text-[#09172A]">
                      Próximos premios programados
                    </h3>
                  </div>
                  <p className="max-w-md text-xs leading-relaxed text-[#5C6675]">
                    Tu suscripción activa entra automáticamente en cada ciclo
                    mensual sin volver a registrarte.
                  </p>
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {upcomingRaffles.map((raf) => (
                    <div
                      key={raf.id}
                      className="rounded-2xl border border-[#09172A]/[0.08] bg-white p-5 transition hover:border-[#C49B45]/50"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold uppercase tracking-[0.12em] text-[#09172A]">
                          {raf.monthLabel}
                        </span>
                        <span className="font-mono-code text-[11px] text-[#647080]">
                          Ref. {formatMxn(raf.estimatedValueMxn)}
                        </span>
                      </div>
                      <div className="font-serif-editorial mt-2.5 text-lg font-medium text-[#09172A]">
                        {raf.standardPrize}
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-[#9A7426]">
                        <Crown className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong className="font-semibold">
                            Upgrade Kéter:
                          </strong>{" "}
                          {raf.premiumPrize}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* BENEFICIOS Y PATROCINADORES */}
      <section
        id="beneficios"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28"
      >
        <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7426]">
              <Tag className="h-3.5 w-3.5" />
              Beneficios y Patrocinadores
            </span>
            <h2 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-5xl">
              Privilegios en comercios aliados de{" "}
              <span className="italic">Tecamachalco</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#5C6675]">
            Disfruta beneficios inmediatos mostrando tu credencial digital de
            socio activo en{" "}
            <Link
              href="/mi-cuenta"
              className="font-medium text-[#09172A] underline decoration-[#C49B45]/70 underline-offset-4 transition hover:text-[#9A7426]"
            >
              /mi-cuenta
            </Link>
            .
          </p>
        </Reveal>

        <StaggerGroup className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {sponsors.map((sp) => (
            <StaggerItem key={sp.id}>
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                className="flex h-full flex-col rounded-[22px] border border-[#09172A]/[0.08] bg-white p-6 transition-colors hover:border-[#C49B45]/50 hover:shadow-[0_18px_40px_-24px_rgba(9,23,42,0.16)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#647080]">
                    {sp.category}
                  </span>
                  {sp.isFeatured && (
                    <span className="rounded-full bg-[#F6EFE0] px-2.5 py-0.5 text-[10px] font-semibold text-[#8E6C23]">
                      Destacado
                    </span>
                  )}
                </div>
                <h3 className="font-serif-editorial mt-3 text-xl font-medium text-[#09172A]">
                  {sp.businessName}
                </h3>
                <p className="mt-1.5 text-sm font-medium text-emerald-800">
                  {sp.perkTitle}
                </p>
                <p className="mt-2.5 flex-1 text-xs leading-relaxed text-[#5C6675]">
                  {sp.perkDescription}
                </p>
                <div className="mt-5 flex items-center gap-1.5 text-[11px] text-[#808B9A]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C49B45]" />
                  {sp.location}
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleCopyDiscount(sp.discountCode)}
                  className="mt-4 flex items-center justify-between rounded-xl border border-[#09172A]/[0.1] bg-[#F8F6F1] px-3.5 py-2.5 text-xs font-medium text-[#09172A] transition hover:border-[#09172A]/40 hover:bg-white"
                >
                  <span className="font-mono-code font-semibold tracking-wide">
                    {sp.discountCode}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#5C6675]">
                    {copiedCode === sp.discountCode ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        <span className="text-emerald-700">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </>
                    )}
                  </span>
                </motion.button>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* MURO DE GANADORES */}
      <section
        id="ganadores"
        className="border-y border-[#09172A]/[0.07] bg-white py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7426]">
              <Trophy className="h-3.5 w-3.5" />
              Muro de Ganadores
            </span>
            <h2 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-5xl">
              Ganadores reales,{" "}
              <span className="italic">comunidad real</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5C6675] sm:text-base">
              Cada sorteo queda registrado con folio verificado, plan
              participante y huella criptográfica auditable.
            </p>
          </Reveal>

          <StaggerGroup className="mt-14 grid gap-6 md:grid-cols-3">
            {winners.map((win) => (
              <StaggerItem key={win.id}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                  className="flex h-full flex-col rounded-[24px] border border-[#09172A]/[0.08] bg-[#FAF8F3] p-7 transition-colors hover:border-[#C49B45]/45"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#647080]">
                      {win.monthLabel}
                    </span>
                    <span className="font-mono-code rounded-full bg-[#09172A] px-3 py-1 text-[11px] font-medium text-[#E2C57C]">
                      {win.folioCode}
                    </span>
                  </div>

                  <div className="mt-6 flex items-center gap-3.5">
                    <div className="font-serif-editorial flex h-11 w-11 items-center justify-center rounded-full border border-[#C49B45]/40 bg-[#09172A] text-sm font-medium text-[#E2C57C]">
                      {win.winnerName
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)}
                    </div>
                    <div>
                      <div className="text-base font-semibold text-[#09172A]">
                        {win.winnerName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5C6675]">
                        <span>{win.planName}</span>
                        {win.upgradedPremium && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F6EFE0] px-2 py-0.5 text-[10px] font-semibold text-[#8E6C23]">
                            <Crown className="h-2.5 w-2.5" />
                            Upgrade
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#09172A]/[0.07] bg-white px-3.5 py-2.5 text-xs font-medium text-[#09172A]">
                    <Award className="h-4 w-4 shrink-0 text-[#C49B45]" />
                    <span>{win.prizeWon}</span>
                  </div>

                  <p className="font-serif-editorial mt-5 flex-1 text-[15px] italic leading-relaxed text-[#3E4B5C]">
                    &ldquo;{win.testimonial}&rdquo;
                  </p>

                  <div className="mt-6 flex items-center gap-1.5 border-t border-[#09172A]/[0.08] pt-4 font-mono-code text-[10px] text-[#808B9A]">
                    <Lock className="h-3 w-3 text-emerald-700" />
                    SHA-256: {win.drawHashShort}
                  </div>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* TRANSPARENCIA Y SORTEO AUDITABLE */}
      <section
        id="reglas"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28"
      >
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Reglas Transparentes
          </span>
          <h2 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-5xl">
            Un sorteo{" "}
            <span className="italic">100% auditable</span> cada mes
          </h2>
        </Reveal>

        <StaggerGroup className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {TRANSPARENCY_STEPS.map((item) => (
            <StaggerItem key={item.step}>
              <div className="border-t border-[#09172A]/[0.14] pt-6">
                <div className="font-serif-editorial text-3xl font-normal italic text-[#C49B45]">
                  {item.step}
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#09172A]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-[#5C6675]">
                  {item.description}
                </p>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* PREGUNTAS FRECUENTES */}
      <section
        id="faq"
        className="border-t border-[#09172A]/[0.07] bg-white py-20 sm:py-28"
      >
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <Reveal className="text-center">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7426]">
              Resolviendo tus dudas
            </span>
            <h2 className="font-serif-editorial mt-3 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-5xl">
              Preguntas Frecuentes
            </h2>
            <p className="mt-3 text-sm text-[#5C6675]">
              ¿Tienes otra pregunta? Escribe al Asistente IA en la esquina
              inferior derecha.
            </p>
          </Reveal>

          <div className="mt-12 divide-y divide-[#09172A]/[0.09] border-y border-[#09172A]/[0.09]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left text-[15px] font-medium text-[#09172A] transition-colors hover:text-[#9A7426]"
                  >
                    <span>{item.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#09172A]/[0.1] text-[#5C6675]"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="faq-body"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="pb-6 pr-10 text-sm leading-relaxed text-[#5C6675]">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <SubscriptionModal
        plan={selectedPlan}
        initialReferralCode={referralCode}
        onClose={() => setSelectedPlan(null)}
        onCompleted={refreshOverview}
      />
    </div>
  );
}
