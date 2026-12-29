"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Gift,
  History,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  EDITORIAL_EASE,
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/motion-primitives";
import { OrIsraelLogo } from "@/components/or-israel-logo";
import { formatDateEs, formatDateTimeEs, formatMxn } from "@/lib/format";
import type { ShabbatGuardStatus } from "@/lib/shabbat-guard";
import type {
  Member,
  Payment,
  Plan,
  Raffle,
  Referral,
  SponsorPerk,
  Subscription,
  Ticket as TicketModel,
} from "@/lib/types";

interface HistoricalTicket extends TicketModel {
  raffleTitle: string;
  monthLabel: string;
  won: boolean;
}

interface DemoMemberOption {
  id: string;
  fullName: string;
  email: string;
  planName: string;
  status: string;
}

interface MemberPortalPayload {
  authenticated: boolean;
  mode: "live" | "sandbox";
  member: Member | null;
  subscription: Subscription | null;
  plan: Plan | null;
  activeRaffle: Raffle;
  currentTickets: TicketModel[];
  historicalTickets: HistoricalTicket[];
  payments: Payment[];
  referrals: Referral[];
  referralUrl: string;
  sponsors: SponsorPerk[];
  shabbatGuard: ShabbatGuardStatus;
  demoMembers: DemoMemberOption[];
}

function statusBadge(status: string) {
  switch (status) {
    case "authorized":
    case "approved":
      return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
    case "past_due":
    case "rejected":
      return "bg-red-50/90 text-red-700 border-red-200/80";
    case "pending":
      return "bg-amber-50/90 text-amber-800 border-amber-200/80";
    default:
      return "bg-[#F1EDE4] text-[#4D596A] border-[#09172A]/[0.08]";
  }
}

function statusLabel(status: string) {
  switch (status) {
    case "authorized":
      return "Suscripción Activa";
    case "approved":
      return "Aprobado";
    case "past_due":
      return "Pago por regularizar";
    case "rejected":
      return "Rechazado";
    case "pending":
      return "Pendiente";
    case "paused":
      return "Pausada";
    case "cancelled":
      return "Cancelada";
    default:
      return status;
  }
}

export function MemberPortalClient({
  initialMemberId,
  initialSandboxPreapproval,
}: {
  initialMemberId?: string;
  initialSandboxPreapproval?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialMemberId || "");
  const [lookupInput, setLookupInput] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [data, setData] = useState<MemberPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchMemberData = useCallback(
    async (opts?: { memberId?: string; sandboxPreapproval?: string }) => {
      setLoading(true);
      setLookupError(null);
      try {
        const search = new URLSearchParams();
        if (opts?.memberId) search.set("memberId", opts.memberId);
        if (opts?.sandboxPreapproval) {
          search.set("sandbox_preapproval", opts.sandboxPreapproval);
        }
        const qs = search.toString() ? `?${search.toString()}` : "";
        const res = await fetch(`/api/member${qs}`, { cache: "no-store" });
        if (res.ok) {
          const json: MemberPortalPayload = await res.json();
          setData(json);
          setSelectedId(json.member?.id ?? "");
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get("memberId") || initialMemberId || "";
    const paramPreapproval =
      params.get("sandbox_preapproval") || initialSandboxPreapproval || "";
    fetchMemberData({
      memberId: paramId || undefined,
      sandboxPreapproval: paramPreapproval || undefined,
    });
  }, [fetchMemberData, initialMemberId, initialSandboxPreapproval]);

  async function handleMemberLookup(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    setLookingUp(true);
    setLookupError(null);
    try {
      const res = await fetch("/api/member/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: cleaned }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLookupError(
          json.error ||
            "No encontramos una cuenta con ese correo, teléfono o código."
        );
        return;
      }
      setData(json);
      setSelectedId(json.member?.id ?? "");
      setLookupInput("");
      showToast(`Sesión abierta para ${json.member.fullName}.`);
    } catch {
      setLookupError("Error consultando tu cuenta. Intenta de nuevo.");
    } finally {
      setLookingUp(false);
    }
  }

  async function handleMemberLogout() {
    await fetch("/api/member/logout", { method: "POST" });
    setSelectedId("");
    setLookupError(null);
    setData((prev) =>
      prev
        ? {
            ...prev,
            authenticated: false,
            member: null,
            subscription: null,
            plan: null,
            currentTickets: [],
            historicalTickets: [],
            payments: [],
            referrals: [],
          }
        : null
    );
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleTogglePreference(
    field: "notifyWhatsapp" | "notifyEmail",
    nextVal: boolean
  ) {
    if (!data?.member) return;
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/member/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: data.member.id,
          [field]: nextVal,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setData((prev) => (prev ? { ...prev, member: json.member } : prev));
        showToast("Preferencias de notificación actualizadas.");
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "No se pudieron guardar tus preferencias.");
      }
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleSimulateRecoveryPayment() {
    if (!data?.subscription || !data.plan || !data.member) return;
    setRecovering(true);
    try {
      const res = await fetch("/api/webhooks/mercadopago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "subscription_authorized_payment",
          action: "payment.approved",
          status: "approved",
          sandbox_simulated: true,
          subscription_id: data.subscription.id,
          amount_mxn: data.plan.amountMxn,
        }),
      });
      if (res.ok) {
        const result = await res.json();
        showToast(
          `Pago regularizado. Folios emitidos: ${(result.foliosIssued || []).join(", ")}`
        );
        await fetchMemberData({ memberId: data.member.id });
      }
    } finally {
      setRecovering(false);
    }
  }

  function handleCopyReferral() {
    if (!data) return;
    navigator.clipboard?.writeText(data.referralUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading && !data) {
    return (
      <div className="mx-auto flex max-w-6xl items-center justify-center px-5 py-28 text-sm text-[#5C6675]">
        <Loader2 className="mr-2.5 h-4 w-4 animate-spin text-[#9A7426]" />
        Cargando tu Portal de Socio...
      </div>
    );
  }

  if (!data) return null;

  if (!data.authenticated || !data.member) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 sm:px-8 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
          className="rounded-[28px] border border-[#09172A]/[0.09] bg-white p-8 shadow-[0_24px_60px_-32px_rgba(9,23,42,0.18)] sm:p-10"
        >
          <OrIsraelLogo
            variant="dark"
            size="md"
            showSubtitle
            subtitle="Portal del Socio"
          />

          <div className="mt-7 h-px bg-[#09172A]/[0.07]" />

          <h1 className="font-serif-editorial mt-7 text-3xl font-normal tracking-[-0.02em] text-[#09172A]">
            Consulta tu cuenta y{" "}
            <span className="italic text-[#9A7426]">folios</span>
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6675]">
            Ingresa tu <strong className="font-medium text-[#09172A]">correo electrónico</strong>,{" "}
            <strong className="font-medium text-[#09172A]">WhatsApp (10 dígitos)</strong> o{" "}
            <strong className="font-medium text-[#09172A]">código de socio</strong> para consultar
            tus folios de {data.activeRaffle.monthLabel}, historial de
            aportaciones y enlace de referidos.
          </p>

          <form onSubmit={handleMemberLookup} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="member-lookup-input"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#5C6675]"
              >
                Correo, WhatsApp o código de socio
              </label>
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#808B9A]" />
                <input
                  id="member-lookup-input"
                  type="text"
                  required
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="Ej. nombre@correo.com, 55 1234 5678 o DAVID27"
                  className="w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 py-3 pl-10 pr-4 text-sm text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white"
                />
              </div>
            </div>

            {lookupError && (
              <div className="rounded-xl border border-red-200/80 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {lookupError}
              </div>
            )}

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              disabled={lookingUp || !lookupInput.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#09172A] px-5 py-3.5 text-sm font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-55"
            >
              {lookingUp ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Consultando tu cuenta...
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4 text-[#D8B76A]" />
                  Ver mis folios y suscripción
                </>
              )}
            </motion.button>
          </form>

          {data.mode === "sandbox" && data.demoMembers.length > 0 && (
            <div className="mt-7 border-t border-[#09172A]/[0.07] pt-6">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#808B9A]">
                Acceso rápido · Modo Sandbox
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {data.demoMembers.slice(0, 3).map((dm) => (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => fetchMemberData({ memberId: dm.id })}
                    className="rounded-full border border-[#09172A]/[0.1] bg-[#F8F6F1] px-3.5 py-1.5 text-xs font-medium text-[#09172A] transition hover:border-[#C49B45] hover:bg-white"
                  >
                    {dm.fullName} · {statusLabel(dm.status)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 border-t border-[#09172A]/[0.07] pt-5 text-center text-xs text-[#647080]">
            ¿Aún no eres socio del Club Or Israel?{" "}
            <Link
              href="/#planes"
              className="font-medium text-[#09172A] underline decoration-[#C49B45] underline-offset-4 transition hover:text-[#9A7426]"
            >
              Elige tu plan mensual aquí
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const {
    member,
    subscription,
    plan,
    activeRaffle,
    currentTickets,
    historicalTickets,
    payments,
    referrals,
    referralUrl,
    shabbatGuard,
    demoMembers,
    mode,
  } = data;

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `¡Shalom! Únete al Club de Socios de Or Israel México en Tecamachalco y participa en la Rifa del Mes. Usando mi enlace ambos ganamos 1 folio extra: ${referralUrl}`
  )}`;

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
      {/* Barra superior compacta */}
      <div className="mb-7 flex flex-col gap-3 rounded-2xl border border-[#09172A]/[0.08] bg-white px-4 py-3.5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <form
            onSubmit={handleMemberLookup}
            className="flex flex-1 flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[230px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#808B9A]" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Consultar otra cuenta por correo, WhatsApp o código..."
                className="w-full rounded-full border border-[#09172A]/[0.1] bg-[#F8F6F1] py-1.5 pl-9 pr-3.5 text-xs text-[#09172A] outline-none transition placeholder:text-[#808B9A] focus:border-[#09172A]/40 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={lookingUp || !lookupInput.trim()}
              className="rounded-full bg-[#09172A] px-4 py-1.5 text-xs font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-45"
            >
              {lookingUp ? "Buscando..." : "Consultar"}
            </button>
          </form>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {mode === "sandbox" && demoMembers.length > 0 && (
              <select
                aria-label="Seleccionar socio demo"
                value={selectedId}
                onChange={(e) => fetchMemberData({ memberId: e.target.value })}
                className="w-full max-w-full truncate rounded-full border border-[#09172A]/[0.1] bg-[#F8F6F1] px-3.5 py-1.5 text-xs font-medium text-[#09172A] outline-none focus:border-[#09172A] sm:w-auto sm:max-w-[280px]"
              >
                {demoMembers.map((dm) => (
                  <option key={dm.id} value={dm.id}>
                    Demo: {dm.fullName} · {dm.planName} ({statusLabel(dm.status)})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() =>
                fetchMemberData({
                  memberId: mode === "sandbox" ? member.id : undefined,
                })
              }
              aria-label="Actualizar datos"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#09172A]/[0.1] text-[#5C6675] transition hover:bg-[#F8F6F1] hover:text-[#09172A]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={handleMemberLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#09172A]/[0.1] px-3.5 py-1.5 text-xs font-medium text-[#5C6675] transition hover:bg-[#F8F6F1] hover:text-[#09172A]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {lookupError && (
          <div className="rounded-xl border border-red-200/80 bg-red-50/80 px-3.5 py-2 text-xs font-medium text-red-700">
            {lookupError}
          </div>
        )}
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key="member-toast"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="mb-6 flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/80 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Alerta de cobro rechazado */}
      {subscription?.status === "past_due" && (
        <div className="mb-7 flex flex-col justify-between gap-4 rounded-[22px] border border-red-200/90 bg-red-50/70 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h2 className="text-sm font-semibold text-red-950">
                Tu aportación mensual requiere actualizar tarjeta
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-red-800">
                El banco rechazó el último cobro de{" "}
                <strong>{plan?.name}</strong> ({formatMxn(plan?.amountMxn ?? 0)}
                ). Regulariza tu tarjeta antes del{" "}
                <strong>{formatDateEs(activeRaffle.closesAt)}</strong> para
                emitir tus folios de {activeRaffle.monthLabel}.
              </p>
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={handleSimulateRecoveryPayment}
            disabled={recovering}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-red-700 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-60"
          >
            {recovering ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            Actualizar tarjeta y reactivar folios
          </motion.button>
        </div>
      )}

      {/* Header + Credencial Digital */}
      <Reveal className="grid gap-6 lg:grid-cols-12">
        <div className="bg-or-hero relative overflow-hidden rounded-[28px] border border-white/[0.1] p-7 text-[#FAF8F3] sm:p-8 lg:col-span-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#D8B76A]/55 to-transparent"
          />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#D8B76A]">
                ¡Shalom, {member.fullName}!
              </div>
              <h1 className="font-serif-editorial mt-2 text-3xl font-normal tracking-tight text-white sm:text-4xl">
                {plan?.name ?? "Sin membresía activa"}
              </h1>
              <p className="mt-1.5 text-xs text-slate-400">
                {member.email} · WhatsApp {member.phoneE164}
              </p>
            </div>
            {subscription && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-semibold ${statusBadge(
                  subscription.status
                )}`}
              >
                {statusLabel(subscription.status)}
              </span>
            )}
          </div>

          <div className="mt-7 grid gap-6 border-t border-white/[0.1] pt-6 sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Aportación mensual
              </div>
              <div className="font-serif-editorial mt-1.5 text-2xl font-normal text-white">
                {plan ? `${formatMxn(plan.amountMxn)}/mes` : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Próximo cobro MP
              </div>
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-100">
                <Calendar className="h-4 w-4 text-[#D8B76A]" />
                {subscription
                  ? formatDateEs(subscription.nextPaymentDate)
                  : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Nivel de premio
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-sm font-medium text-[#E2C57C]">
                {plan?.isPremium ? (
                  <>
                    <Crown className="h-4 w-4" />
                    Upgrade Premium Activo
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Premio Estándar Mensual
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/#planes"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D8B76A] px-4 py-2 text-xs font-semibold text-[#06101E] transition hover:bg-[#E5C983]"
            >
              Cambiar o mejorar plan
            </Link>
            <Link
              href="/#beneficios"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.16] px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08]"
            >
              Ver descuentos comunitarios
            </Link>
          </div>
        </div>

        {/* Credencial Digital de Socio */}
        <div className="flex flex-col justify-between rounded-[28px] border border-[#C49B45]/35 bg-gradient-to-br from-[#FFFDF8] via-[#FAF5E9] to-[#F3E9D2] p-7 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <OrIsraelLogo variant="dark" size="sm" />
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C49B45]/30 bg-white/80 text-[#09172A]">
                <QrCode className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8E6C23]">
              Credencial Digital · Tecamachalco
            </div>
            <div className="font-serif-editorial mt-1 text-2xl font-medium text-[#09172A]">
              {member.fullName}
            </div>
            <div className="font-mono-code mt-1 text-xs text-[#5C6675]">
              ID SOCIO · {member.referralCode}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#5C6675]">
              Presenta esta credencial en comercios kosher y patrocinadores
              aliados de Or Israel México para aplicar tus descuentos.
            </p>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-[#C49B45]/25 pt-4 text-xs">
            <span className="font-medium text-[#09172A]">
              {plan?.name ?? "Socio"}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {subscription?.status === "authorized"
                ? "Vigente"
                : "Pendiente de pago"}
            </span>
          </div>
        </div>
      </Reveal>

      {/* Folios del Mes Actual + Referidos */}
      <div className="mt-7 grid gap-6 lg:grid-cols-12">
        <Reveal className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
                <Ticket className="h-5 w-5 text-[#9A7426]" />
                Tus Folios · {activeRaffle.monthLabel}
              </h2>
              <p className="mt-1 text-xs text-[#647080]">
                {activeRaffle.title} · Cierra el{" "}
                {formatDateEs(activeRaffle.closesAt)}
              </p>
            </div>
            <span className="rounded-full bg-[#09172A] px-3.5 py-1 text-xs font-medium text-[#E2C57C]">
              {currentTickets.length}{" "}
              {currentTickets.length === 1 ? "folio activo" : "folios activos"}
            </span>
          </div>

          {currentTickets.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#09172A]/[0.14] bg-[#F8F6F1] p-7 text-center text-sm text-[#5C6675]">
              Aún no tienes folios emitidos para {activeRaffle.monthLabel}. Una
              vez aprobado tu cobro mensual en Mercado Pago aparecerán aquí al
              instante.
            </div>
          ) : (
            <StaggerGroup className="mt-6 grid gap-3 sm:grid-cols-2">
              {currentTickets.map((t) => (
                <StaggerItem key={t.id}>
                  <div className="flex items-center justify-between rounded-2xl border border-[#09172A]/[0.08] bg-[#FAF8F3] px-4 py-3.5 transition hover:border-[#C49B45]/50">
                    <div>
                      <div className="font-mono-code text-base font-semibold tracking-wide text-[#09172A]">
                        {t.folioCode}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#647080]">
                        {t.source === "referral_bonus"
                          ? "Bono por Referido (+1 extra)"
                          : t.source === "extra_purchase"
                            ? "Boleto adicional"
                            : "Emisión automática mensual"}
                      </div>
                    </div>
                    {t.isPremiumEligible ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EFE0] px-2.5 py-1 text-[10px] font-semibold text-[#8E6C23]">
                        <Crown className="h-3 w-3" />
                        Premium
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">
                        Confirmado
                      </span>
                    )}
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          )}

          {historicalTickets.length > 0 && (
            <div className="mt-8 border-t border-[#09172A]/[0.07] pt-6">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#647080]">
                <History className="h-3.5 w-3.5" />
                Historial de folios anteriores
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#09172A]/[0.08] text-[#808B9A]">
                      <th className="py-2.5 font-medium">Folio</th>
                      <th className="py-2.5 font-medium">Rifa</th>
                      <th className="py-2.5 font-medium">Origen</th>
                      <th className="py-2.5 text-right font-medium">
                        Resultado
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#09172A]/[0.06]">
                    {historicalTickets.map((ht) => (
                      <tr key={ht.id}>
                        <td className="py-3 font-mono-code font-semibold text-[#09172A]">
                          {ht.folioCode}
                        </td>
                        <td className="py-3 text-[#4D596A]">{ht.monthLabel}</td>
                        <td className="py-3 text-[#647080]">
                          {ht.source === "referral_bonus"
                            ? "Referido"
                            : "Suscripción"}
                        </td>
                        <td className="py-3 text-right">
                          {ht.won ? (
                            <span className="rounded-full bg-[#F6EFE0] px-2.5 py-0.5 font-semibold text-[#8E6C23]">
                              ¡Ganador!
                            </span>
                          ) : (
                            <span className="text-[#808B9A]">Participó</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Reveal>

        {/* Programa de Referidos */}
        <Reveal
          delay={0.08}
          className="flex flex-col rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-5"
        >
          <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
            <Gift className="h-5 w-5 text-[#9A7426]" />
            Programa de Referidos
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#5C6675]">
            Comparte tu enlace con amigos y familiares de la comunidad. Por cada
            nuevo socio que complete su primer cobro,{" "}
            <strong className="font-semibold text-[#09172A]">
              ambos reciben 1 folio extra automático
            </strong>{" "}
            ese mes.
          </p>

          <div className="mt-5 rounded-2xl border border-[#09172A]/[0.08] bg-[#F8F6F1] p-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#808B9A]">
              Tu código único
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="font-mono-code text-xl font-semibold tracking-wider text-[#09172A]">
                {member.referralCode}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleCopyReferral}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#09172A] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F3] transition hover:bg-[#132946]"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ¡Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar enlace
                  </>
                )}
              </motion.button>
            </div>
            <div className="mt-2.5 truncate font-mono-code text-[11px] text-[#647080]">
              {referralUrl}
            </div>
          </div>

          <a
            href={whatsappShareHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3.5 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-xs font-medium text-white transition hover:bg-emerald-800"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartir invitación por WhatsApp
          </a>

          <div className="mt-6 flex-1 border-t border-[#09172A]/[0.07] pt-5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#647080]">
              Amigos referidos ({referrals.length})
            </div>
            {referrals.length === 0 ? (
              <p className="mt-2.5 text-xs leading-relaxed text-[#647080]">
                Todavía no tienes referidos registrados. Comparte tu código para
                ganar tu primer folio extra.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {referrals.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-[#09172A]/[0.07] bg-[#FAF8F3] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-[#09172A]">
                        {r.referredName}
                      </div>
                      <div className="text-[11px] text-[#808B9A]">
                        Ciclo {r.cycleYm}
                      </div>
                    </div>
                    {r.bonusTicketFolio ? (
                      <span className="font-mono-code rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                        {r.bonusTicketFolio}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                        Pendiente de pago
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>
      </div>

      {/* Historial de Pagos + Preferencias */}
      <div className="mt-7 grid gap-6 lg:grid-cols-12">
        <Reveal className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-7">
          <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
            <CreditCard className="h-5 w-5 text-[#9A7426]" />
            Historial de Aportaciones
          </h2>
          <p className="mt-1 text-xs text-[#647080]">
            Pagos procesados de forma recurrente por Mercado Pago México.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#09172A]/[0.08] text-[#808B9A]">
                  <th className="py-2.5 font-medium">Fecha</th>
                  <th className="py-2.5 font-medium">Ciclo</th>
                  <th className="py-2.5 font-medium">ID Pago MP</th>
                  <th className="py-2.5 font-medium">Monto</th>
                  <th className="py-2.5 text-right font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#09172A]/[0.06]">
                {payments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-7 text-center text-[#808B9A]"
                    >
                      Sin cobros registrados todavía.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3.5 text-[#4D596A]">
                        {formatDateTimeEs(p.paidAt || p.createdAt)}
                      </td>
                      <td className="py-3.5 font-mono-code text-[#647080]">
                        {p.cycleYm}
                      </td>
                      <td className="py-3.5 font-mono-code text-[#808B9A]">
                        {p.mpPaymentId}
                      </td>
                      <td className="py-3.5 font-semibold text-[#09172A]">
                        {formatMxn(p.amountMxn)}
                      </td>
                      <td className="py-3.5 text-right">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusBadge(
                            p.status
                          )}`}
                        >
                          {statusLabel(p.status)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Reveal>

        <Reveal
          delay={0.08}
          className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-5"
        >
          <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
            <Bell className="h-5 w-5 text-[#9A7426]" />
            Preferencias de Aviso
          </h2>
          <p className="mt-1 text-xs text-[#647080]">
            Elige por qué canales deseas recibir tus folios mensuales, avisos de
            sorteo y alertas de tarjeta.
          </p>

          <div className="mt-6 space-y-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#09172A]/[0.08] bg-[#FAF8F3]/60 p-4 transition hover:border-[#C49B45]/50">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-[#09172A]">
                    WhatsApp (Kapso)
                  </div>
                  <div className="mt-0.5 text-xs text-[#647080]">
                    {member.phoneE164} · Folios y recordatorios al instante
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={member.notifyWhatsapp}
                disabled={savingPrefs}
                onChange={(e) =>
                  handleTogglePreference("notifyWhatsapp", e.target.checked)
                }
                className="h-4 w-4 shrink-0 accent-[#09172A]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#09172A]/[0.08] bg-[#FAF8F3]/60 p-4 transition hover:border-[#C49B45]/50">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09172A]/[0.06] text-[#09172A]">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-[#09172A]">
                    Correo Electrónico (Resend)
                  </div>
                  <div className="mt-0.5 text-xs text-[#647080]">
                    {member.email} · Recibos mensuales y resultados
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={member.notifyEmail}
                disabled={savingPrefs}
                onChange={(e) =>
                  handleTogglePreference("notifyEmail", e.target.checked)
                }
                className="h-4 w-4 shrink-0 accent-[#09172A]"
              />
            </label>

            <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                Guardia Halájica de Shabat ({shabbatGuard.timezone})
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-800">
                {shabbatGuard.reason}
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
