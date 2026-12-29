"use client";

import Link from "next/link";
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
import { useCallback, useEffect, useState } from "react";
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
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "past_due":
    case "rejected":
      return "bg-red-100 text-red-800 border-red-200";
    case "pending":
      return "bg-amber-100 text-amber-800 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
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
      <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-24 text-slate-600">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0B1F3A]" />
        Cargando tu Portal de Socio...
      </div>
    );
  }

  if (!data) return null;

  if (!data.authenticated || !data.member) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0B1F3A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C6922B]" />
            Portal del Socio · Or Israel México
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-[#0B1F3A]">
            Consulta tu Cuenta y Folios
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Ingresa el <strong>correo electrónico</strong>,{" "}
            <strong>teléfono WhatsApp (10 dígitos)</strong> o{" "}
            <strong>código de socio</strong> con el que te registraste para ver
            tus folios de {data.activeRaffle.monthLabel}, tu historial de
            aportaciones y tu enlace de referidos.
          </p>

          <form onSubmit={handleMemberLookup} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="member-lookup-input"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Correo, WhatsApp o código de socio
              </label>
              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="member-lookup-input"
                  type="text"
                  required
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="Ej. nombre@correo.com, 55 1234 5678 o DAVID27"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15"
                />
              </div>
            </div>

            {lookupError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {lookupError}
              </div>
            )}

            <button
              type="submit"
              disabled={lookingUp || !lookupInput.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#14335C] disabled:opacity-60"
            >
              {lookingUp ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Consultando tu cuenta...
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4 text-[#F2C96B]" />
                  Ver mis folios y suscripción
                </>
              )}
            </button>
          </form>

          {data.mode === "sandbox" && data.demoMembers.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Acceso rápido Modo Sandbox
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.demoMembers.slice(0, 3).map((dm) => (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => fetchMemberData({ memberId: dm.id })}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] transition hover:bg-slate-100"
                  >
                    {dm.fullName} ({statusLabel(dm.status)})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            ¿Aún no eres socio del Club Or Israel?{" "}
            <Link
              href="/#planes"
              className="font-bold text-[#0B1F3A] underline decoration-[#C6922B]"
            >
              Elige tu plan mensual aquí
            </Link>
          </div>
        </div>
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
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Barra superior: consulta segura de cuenta + selector solo en modo sandbox */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <form
            onSubmit={handleMemberLookup}
            className="flex flex-1 flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[230px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Consultar otra cuenta por correo, WhatsApp o código..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#0B1F3A] focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={lookingUp || !lookupInput.trim()}
              className="rounded-xl bg-[#0B1F3A] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#14335C] disabled:opacity-50"
            >
              {lookingUp ? "Buscando..." : "Consultar"}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "sandbox" && demoMembers.length > 0 && (
              <select
                aria-label="Seleccionar socio demo"
                value={selectedId}
                onChange={(e) => fetchMemberData({ memberId: e.target.value })}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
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
              onClick={() => fetchMemberData({ memberId: mode === "sandbox" ? member.id : undefined })}
              aria-label="Actualizar datos"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleMemberLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {lookupError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {lookupError}
          </div>
        )}
      </div>

      {toast && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Alerta de cobro rechazado / recuperación */}
      {subscription?.status === "past_due" && (
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <h2 className="text-sm font-bold text-red-900">
                Tu aportación mensual requiere actualizar tarjeta
              </h2>
              <p className="mt-1 text-xs text-red-800">
                El banco rechazó el último cobro de{" "}
                <strong>{plan?.name}</strong> ({formatMxn(plan?.amountMxn ?? 0)}
                ). Regulariza tu tarjeta antes del{" "}
                <strong>{formatDateEs(activeRaffle.closesAt)}</strong> para
                emitir tus folios de {activeRaffle.monthLabel}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSimulateRecoveryPayment}
            disabled={recovering}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {recovering ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            Actualizar tarjeta y reactivar folios
          </button>
        </div>
      )}

      {/* Header + Credencial Digital */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl bg-gradient-to-br from-[#0B1F3A] to-[#163866] p-6 text-white shadow-lg lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F2C96B]">
                ¡Shalom, {member.fullName}!
              </div>
              <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
                {plan?.name ?? "Sin membresía activa"}
              </h1>
              <p className="mt-1 text-xs text-slate-300">
                {member.email} · WhatsApp {member.phoneE164}
              </p>
            </div>
            {subscription && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusBadge(
                  subscription.status
                )}`}
              >
                {statusLabel(subscription.status)}
              </span>
            )}
          </div>

          <div className="mt-6 grid gap-4 border-t border-white/15 pt-5 sm:grid-cols-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-300">
                Aportación mensual
              </div>
              <div className="mt-1 text-xl font-bold text-white">
                {plan ? `${formatMxn(plan.amountMxn)}/mes` : "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-300">
                Próximo cobro MP
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-base font-semibold text-white">
                <Calendar className="h-4 w-4 text-[#F2C96B]" />
                {subscription ? formatDateEs(subscription.nextPaymentDate) : "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-300">
                Nivel de premio
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#F6D587]">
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

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/#planes"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              Cambiar o mejorar plan
            </Link>
            <Link
              href="/#beneficios"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              Ver descuentos comunitarios
            </Link>
          </div>
        </div>

        {/* Credencial Digital de Socio */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#D4A039]/40 bg-gradient-to-br from-[#FFFDF7] to-[#FDF6E3] p-6 shadow-xs lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9A6E18]">
                Credencial Digital · Tecamachalco
              </span>
              <QrCode className="h-6 w-6 text-[#0B1F3A]" />
            </div>
            <div className="mt-3 text-lg font-extrabold text-[#0B1F3A]">
              {member.fullName}
            </div>
            <div className="font-mono-code text-xs text-slate-600">
              ID SOCIO: {member.referralCode}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Presenta esta credencial en comercios kosher y patrocinadores
              aliados de Or Israel México para aplicar tus descuentos de socio
              activo.
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[#D4A039]/25 pt-3 text-xs">
            <span className="font-semibold text-[#0B1F3A]">
              {plan?.name ?? "Socio"}
            </span>
            <span className="font-bold text-emerald-700">
              {subscription?.status === "authorized"
                ? "Vigente"
                : "Pendiente de pago"}
            </span>
          </div>
        </div>
      </div>

      {/* Folios del Mes Actual + Programa de Referidos */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Folios actuales */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
                <Ticket className="h-5 w-5 text-[#C6922B]" />
                Tus Folios · {activeRaffle.monthLabel}
              </h2>
              <p className="text-xs text-slate-500">
                {activeRaffle.title} · Cierra el{" "}
                {formatDateEs(activeRaffle.closesAt)}
              </p>
            </div>
            <span className="rounded-full bg-[#0B1F3A] px-3 py-1 text-xs font-bold text-[#F2C96B]">
              {currentTickets.length}{" "}
              {currentTickets.length === 1 ? "folio activo" : "folios activos"}
            </span>
          </div>

          {currentTickets.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
              Aún no tienes folios emitidos para {activeRaffle.monthLabel}. Una
              vez aprobado tu cobro mensual en Mercado Pago aparecerán aquí al
              instante.
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {currentTickets.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#FAFBFD] px-4 py-3.5"
                >
                  <div>
                    <div className="font-mono-code text-lg font-extrabold text-[#0B1F3A]">
                      {t.folioCode}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {t.source === "referral_bonus"
                        ? "Bono por Referido (+1 extra)"
                        : t.source === "extra_purchase"
                          ? "Boleto adicional"
                          : "Emisión automática mensual"}
                    </div>
                  </div>
                  {t.isPremiumEligible ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF6E3] px-2.5 py-1 text-[10px] font-bold text-[#9A6E18]">
                      <Crown className="h-3 w-3" />
                      Premium
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                      Confirmado
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Folios Históricos */}
          {historicalTickets.length > 0 && (
            <div className="mt-7 border-t border-slate-100 pt-5">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <History className="h-3.5 w-3.5" />
                Historial de folios anteriores
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 font-semibold">Folio</th>
                      <th className="py-2 font-semibold">Rifa</th>
                      <th className="py-2 font-semibold">Origen</th>
                      <th className="py-2 font-semibold text-right">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historicalTickets.map((ht) => (
                      <tr key={ht.id}>
                        <td className="py-2.5 font-mono-code font-bold text-[#0B1F3A]">
                          {ht.folioCode}
                        </td>
                        <td className="py-2.5 text-slate-700">
                          {ht.monthLabel}
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {ht.source === "referral_bonus"
                            ? "Referido"
                            : "Suscripción"}
                        </td>
                        <td className="py-2.5 text-right">
                          {ht.won ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                              ¡Ganador!
                            </span>
                          ) : (
                            <span className="text-slate-400">Participó</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Programa de Referidos (+1 folio extra) */}
        <div className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
            <Gift className="h-5 w-5 text-[#C6922B]" />
            Programa de Referidos
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Comparte tu enlace con amigos y familiares de la comunidad. Por cada
            nuevo socio que complete su primer cobro,{" "}
            <strong>ambos reciben 1 folio extra automático</strong> ese mes.
          </p>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tu código único
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono-code text-xl font-extrabold text-[#0B1F3A]">
                {member.referralCode}
              </span>
              <button
                type="button"
                onClick={handleCopyReferral}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#14335C]"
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
              </button>
            </div>
            <div className="mt-2 truncate font-mono-code text-[11px] text-slate-500">
              {referralUrl}
            </div>
          </div>

          <a
            href={whatsappShareHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <Share2 className="h-4 w-4" />
            Compartir invitación por WhatsApp
          </a>

          <div className="mt-5 flex-1 border-t border-slate-100 pt-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Amigos referidos ({referrals.length})
            </div>
            {referrals.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Todavía no tienes referidos registrados. Comparte tu código para
                ganar tu primer folio extra.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {referrals.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#0B1F3A]">
                        {r.referredName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Ciclo {r.cycleYm}
                      </div>
                    </div>
                    {r.bonusTicketFolio ? (
                      <span className="font-mono-code rounded-lg bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                        {r.bonusTicketFolio}
                      </span>
                    ) : (
                      <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                        Pendiente de pago
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Historial de Pagos + Preferencias de Notificación */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Historial de pagos */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
            <CreditCard className="h-5 w-5 text-[#C6922B]" />
            Historial de Aportaciones
          </h2>
          <p className="text-xs text-slate-500">
            Pagos procesados de forma recurrente por Mercado Pago México.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 font-semibold">Fecha</th>
                  <th className="py-2.5 font-semibold">Ciclo</th>
                  <th className="py-2.5 font-semibold">ID Pago MP</th>
                  <th className="py-2.5 font-semibold">Monto</th>
                  <th className="py-2.5 font-semibold text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 text-center text-slate-500"
                    >
                      Sin cobros registrados todavía.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 text-slate-700">
                        {formatDateTimeEs(p.paidAt || p.createdAt)}
                      </td>
                      <td className="py-3 font-mono-code text-slate-600">
                        {p.cycleYm}
                      </td>
                      <td className="py-3 font-mono-code text-slate-500">
                        {p.mpPaymentId}
                      </td>
                      <td className="py-3 font-bold text-[#0B1F3A]">
                        {formatMxn(p.amountMxn)}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge(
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
        </div>

        {/* Preferencias de notificaciones WhatsApp / Correo */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
            <Bell className="h-5 w-5 text-[#C6922B]" />
            Preferencias de Notificaciones
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Elige por qué canales deseas recibir tus folios mensuales, avisos de
            sorteo y alertas de tarjeta.
          </p>

          <div className="mt-5 space-y-4">
            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-[#0B1F3A]/40">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0B1F3A]">
                    WhatsApp (Kapso)
                  </div>
                  <div className="text-xs text-slate-500">
                    {member.phoneE164} · Envío instantáneo de folios y
                    recordatorios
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
                className="mt-1 h-5 w-5 accent-[#0B1F3A]"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-[#0B1F3A]/40">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0B1F3A]">
                    Correo Electrónico (Resend)
                  </div>
                  <div className="text-xs text-slate-500">
                    {member.email} · Recibos mensuales y resultados del sorteo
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
                className="mt-1 h-5 w-5 accent-[#0B1F3A]"
              />
            </label>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                Guardia Halájica de Shabat activa ({shabbatGuard.timezone})
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-800">
                {shabbatGuard.reason}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
