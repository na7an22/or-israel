"use client";

import Link from "next/link";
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
import { useEffect, useState } from "react";
import { CountdownTimer } from "@/components/CountdownTimer";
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

  return (
    <div>
      {/* HERO SECTION */}
      <section className="bg-or-hero relative overflow-hidden text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="lg:col-span-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#D4A039]/40 bg-[#D4A039]/15 px-3.5 py-1.5 text-xs font-semibold text-[#F6D587]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Or Israel México · Tecamachalco</span>
                <span className="text-white/40">•</span>
                <span>Club de Socios Mensuales</span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
                Sostén tu shul cada mes y participa automáticamente en la{" "}
                <span className="text-[#F2C96B]">Rifa del Mes</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Tu suscripción mensual en{" "}
                <strong className="text-white">Or Israel México</strong>{" "}
                financia las tefilot diarias, desayunos de Shajarit, clases de
                Torá, el Irgún infantil y las seudot de Shabat — y te asigna
                folios automáticos cada mes para ganar premios increíbles.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href="#planes"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A039] px-6 py-3.5 text-sm font-bold text-[#071529] shadow-lg shadow-[#D4A039]/25 transition hover:bg-[#E2B24F]"
                >
                  Hacerme Socio Ahora
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/mi-cuenta"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/15"
                >
                  Ya soy socio · Ver mis folios
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 sm:max-w-lg">
                <div>
                  <div className="text-2xl font-extrabold text-white">
                    {stats.activeMembersCount}+
                  </div>
                  <div className="text-xs text-slate-300">
                    Socios activos hoy
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-[#F2C96B]">
                    {stats.activeTicketsCount}
                  </div>
                  <div className="text-xs text-slate-300">
                    Folios en juego este mes
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-emerald-300">
                    100%
                  </div>
                  <div className="text-xs text-slate-300">
                    Sorteo auditable SHA-256
                  </div>
                </div>
              </div>
            </div>

            {/* Hero Spotlight Card — Rifa del Mes + Upgrade Premium (modelo Ototo) */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-200">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Rifa Activa · {activeRaffle.monthLabel}
                  </span>
                  <span className="text-xs font-medium text-slate-300">
                    Cierra {formatDateEs(activeRaffle.closesAt)}
                  </span>
                </div>

                <h2 className="mt-4 text-xl font-bold text-white sm:text-2xl">
                  {activeRaffle.standardPrize}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {activeRaffle.title} · Valor de referencia{" "}
                  {formatMxn(activeRaffle.estimatedValueMxn)} MXN
                </p>

                {/* Upgrade Kéter Premium Callout */}
                <div className="mt-4 rounded-2xl border border-[#D4A039]/45 bg-gradient-to-br from-[#D4A039]/20 to-[#D4A039]/5 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F6D587]">
                    <Crown className="h-4 w-4" />
                    Upgrade Socio Kéter Premium
                  </div>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {activeRaffle.premiumPrize}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-200">
                    Si ganas siendo Socio Kéter ($2,000/mes), tu premio sube
                    automáticamente a la edición Premium.
                  </p>
                </div>

                <div className="mt-5">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Cuenta regresiva para el cierre del sorteo
                  </div>
                  <CountdownTimer closesAt={activeRaffle.closesAt} />
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-slate-300">
                  <span>
                    Patrocina:{" "}
                    <strong className="text-white">
                      {activeRaffle.sponsorName}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(plans[1] ?? plans[0])}
                    className="inline-flex items-center gap-1 font-bold text-[#F2C96B] hover:underline"
                  >
                    Participar
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* IMPACTO COMUNITARIO DE OR ISRAEL MÉXICO */}
      <section id="impacto" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0B1F3A]">
            <HeartHandshake className="h-3.5 w-3.5 text-[#C6922B]" />
            Impacto Comunitario
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1F3A] sm:text-4xl">
            ¿Qué sostiene tu membresía en Or Israel México?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Cada aportación mensual mantiene viva nuestra casa de tefilá y
            estudio en Tecamachalco con puertas abiertas todo el año.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {COMMUNITY_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#D4A039]/60 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1F3A] text-[#F2C96B]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#0B1F3A]">
                  {item.title}
                </h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600">
                  {item.description}
                </p>
                <div className="mt-4 inline-flex w-fit rounded-full bg-[#FDF6E3] px-2.5 py-1 text-[11px] font-bold text-[#8A6114]">
                  {item.metric}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PLANES DE SUSCRIPCIÓN MENSUAL */}
      <section
        id="planes"
        className="border-y border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF6E3] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9A6E18]">
              <Ticket className="h-3.5 w-3.5" />
              Suscripción Mensual · Mercado Pago México
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1F3A] sm:text-4xl">
              Elige tu nivel de Socio Or Israel
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Recibe tus folios automáticamente por WhatsApp y correo cada mes.
              Sin filas, sin transferencias manuales y con referidos que te dan
              folios extra.
            </p>
            {referralCode && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-800">
                <Gift className="h-4 w-4" />
                Código de referido detectado:{" "}
                <span className="font-mono-code font-bold">{referralCode}</span>{" "}
                (+1 folio extra al suscribirte)
              </div>
            )}
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const isHighlighted = plan.slug === "tora";
              const isPremium = plan.isPremium;
              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-3xl p-7 transition ${
                    isPremium
                      ? "border-2 border-[#D4A039] bg-gradient-to-b from-[#0B1F3A] to-[#112B4E] text-white shadow-xl"
                      : isHighlighted
                        ? "border-2 border-[#0B1F3A] bg-white shadow-lg"
                        : "border border-slate-200 bg-white shadow-xs"
                  }`}
                >
                  {plan.badge && (
                    <div
                      className={`absolute -top-3.5 right-6 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                        isPremium
                          ? "bg-[#D4A039] text-[#071529]"
                          : "bg-[#0B1F3A] text-white"
                      }`}
                    >
                      {isPremium ? (
                        <Crown className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-[#F2C96B]" />
                      )}
                      {plan.badge}
                    </div>
                  )}

                  <div>
                    <h3
                      className={`text-xl font-bold ${
                        isPremium ? "text-white" : "text-[#0B1F3A]"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`mt-1 text-xs ${
                        isPremium ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {plan.subtitle}
                    </p>
                  </div>

                  <div className="mt-5 flex items-baseline gap-1.5">
                    <span
                      className={`text-4xl font-extrabold tracking-tight ${
                        isPremium ? "text-[#F2C96B]" : "text-[#0B1F3A]"
                      }`}
                    >
                      {formatMxn(plan.amountMxn)}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        isPremium ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      / mes
                    </span>
                  </div>

                  <div
                    className={`mt-4 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      isPremium
                        ? "bg-white/10 text-[#F6D587]"
                        : "bg-slate-100 text-[#0B1F3A]"
                    }`}
                  >
                    <Ticket className="h-4 w-4" />
                    {plan.ticketsPerMonth}{" "}
                    {plan.ticketsPerMonth === 1
                      ? "folio automático cada mes"
                      : "folios automáticos cada mes"}
                  </div>

                  <p
                    className={`mt-3 text-xs font-semibold ${
                      isPremium ? "text-emerald-300" : "text-slate-700"
                    }`}
                  >
                    {plan.prizeLevel}
                  </p>

                  <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2.5">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isPremium ? "text-[#F2C96B]" : "text-emerald-600"
                          }`}
                        />
                        <span
                          className={
                            isPremium ? "text-slate-200" : "text-slate-600"
                          }
                        >
                          {perk}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => setSelectedPlan(plan)}
                    className={`mt-7 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                      isPremium
                        ? "bg-[#D4A039] text-[#071529] hover:bg-[#E3B252]"
                        : "bg-[#0B1F3A] text-white hover:bg-[#14335C]"
                    }`}
                  >
                    Suscribirme a {plan.name}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Próximas Rifas del Calendario */}
          {upcomingRaffles.length > 0 && (
            <div className="mt-14 rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
                    <Calendar className="h-5 w-5 text-[#C6922B]" />
                    Próximos premios programados
                  </h3>
                  <p className="text-xs text-slate-600">
                    Tu suscripción activa entra automáticamente a cada mes sin
                    que tengas que volver a registrarte.
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {upcomingRaffles.map((raf) => (
                  <div
                    key={raf.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1F3A]">
                        {raf.monthLabel}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                        Ref. {formatMxn(raf.estimatedValueMxn)}
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-bold text-slate-900">
                      {raf.standardPrize}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9A6E18]">
                      <Crown className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        <strong>Upgrade Kéter:</strong> {raf.premiumPrize}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BENEFICIOS Y PATROCINADORES COMUNITARIOS */}
      <section
        id="beneficios"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <Tag className="h-3.5 w-3.5" />
              Beneficios y Patrocinadores Comunitarios
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1F3A]">
              Descuentos exclusivos en comercios aliados de Tecamachalco
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Aunque no ganes la rifa del mes, disfrutas beneficios inmediatos
              mostrando tu credencial digital de socio activo en{" "}
              <Link
                href="/mi-cuenta"
                className="font-semibold text-[#0B1F3A] underline"
              >
                /mi-cuenta
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {sponsors.map((sp) => (
            <div
              key={sp.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#0B1F3A]/5 px-2.5 py-0.5 text-[11px] font-bold text-[#0B1F3A]">
                  {sp.category}
                </span>
                {sp.isFeatured && (
                  <span className="rounded-full bg-[#FDF6E3] px-2 py-0.5 text-[10px] font-bold text-[#9A6E18]">
                    Destacado
                  </span>
                )}
              </div>
              <h3 className="mt-3 text-base font-bold text-[#0B1F3A]">
                {sp.businessName}
              </h3>
              <p className="mt-1.5 text-sm font-semibold text-emerald-700">
                {sp.perkTitle}
              </p>
              <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600">
                {sp.perkDescription}
              </p>
              <div className="mt-4 flex items-center gap-1 text-[11px] text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {sp.location}
              </div>
              <button
                type="button"
                onClick={() => handleCopyDiscount(sp.discountCode)}
                className="mt-3 flex items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B1F3A] transition hover:border-[#0B1F3A]"
              >
                <span className="font-mono-code">{sp.discountCode}</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                  {copiedCode === sp.discountCode ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* MURO DE GANADORES */}
      <section
        id="ganadores"
        className="border-y border-slate-200/80 bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF6E3] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9A6E18]">
              <Trophy className="h-3.5 w-3.5" />
              Muro de Ganadores
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1F3A]">
              Ganadores reales, comunidad real
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Cada sorteo queda registrado con folio verificado, plan
              participante y huella criptográfica auditable.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {winners.map((win) => (
              <div
                key={win.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-[#FAFBFD] p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {win.monthLabel}
                  </span>
                  <span className="font-mono-code rounded-lg bg-[#0B1F3A] px-2.5 py-1 text-xs font-bold text-[#F2C96B]">
                    {win.folioCode}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1F3A] to-[#1D4882] text-sm font-bold text-[#F2C96B]">
                    {win.winnerName
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)}
                  </div>
                  <div>
                    <div className="text-base font-bold text-[#0B1F3A]">
                      {win.winnerName}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-600">
                      <span>{win.planName}</span>
                      {win.upgradedPremium && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FDF6E3] px-2 py-0.5 text-[10px] font-bold text-[#9A6E18]">
                          <Crown className="h-2.5 w-2.5" />
                          Upgrade
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B1F3A]">
                  <Award className="mr-1.5 inline h-4 w-4 text-[#C6922B]" />
                  {win.prizeWon}
                </div>

                <p className="mt-4 flex-1 text-xs italic leading-relaxed text-slate-600">
                  &ldquo;{win.testimonial}&rdquo;
                </p>

                <div className="mt-4 flex items-center gap-1.5 border-t border-slate-200 pt-3 font-mono-code text-[10px] text-slate-500">
                  <Lock className="h-3 w-3 text-emerald-600" />
                  SHA-256: {win.drawHashShort}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REGLAS TRANSPARENTES DEL SORTEO */}
      <section id="reglas" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0B1F3A]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Reglas Transparentes
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1F3A]">
            Cómo garantizamos un sorteo 100% auditable
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRANSPARENCY_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="font-mono-code text-2xl font-extrabold text-[#D4A039]">
                {item.step}
              </div>
              <h3 className="mt-3 text-base font-bold text-[#0B1F3A]">
                {item.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* PREGUNTAS FRECUENTES */}
      <section
        id="faq"
        className="border-t border-slate-200/80 bg-white py-16"
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#0B1F3A]">
              Preguntas Frecuentes
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              ¿Tienes otra duda? Pregúntale al Asistente IA en la esquina
              inferior derecha.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-[#FAFBFD]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#0B1F3A]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-200/70 bg-white px-5 py-4 text-sm leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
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
