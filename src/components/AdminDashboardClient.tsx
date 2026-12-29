"use client";

import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Crown,
  Dices,
  DollarSign,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { formatDateEs, formatDateTimeEs, formatMxn } from "@/lib/format";
import type { ShabbatGuardStatus } from "@/lib/shabbat-guard";
import type {
  IntegrationStatus,
  MessageLog,
  Payment,
  Raffle,
  Subscription,
} from "@/lib/types";

type AdminTab = "sorteo" | "rifas" | "socios" | "mensajes";

interface AdminMemberRow {
  id: string;
  fullName: string;
  email: string;
  phoneE164: string;
  referralCode: string;
  notifyWhatsapp: boolean;
  notifyEmail: boolean;
  subscription: Subscription | null;
  planName: string;
  amountMxn: number;
  isPremium: boolean;
  activeFoliosCount: number;
  activeFolios: string[];
  latestPayment: Payment | null;
}

interface AdminOverviewData {
  metrics: {
    totalMembers: number;
    activeMembers: number;
    pastDueMembers: number;
    pendingMembers: number;
    mrrGrossMxn: number;
    estimatedMpFeesMxn: number;
    estimatedNetToShulMxn: number;
    atRiskMrrMxn: number;
    activeFoliosCount: number;
    premiumFoliosCount: number;
  };
  planBreakdown: Array<{
    slug: string;
    name: string;
    amountMxn: number;
    activeCount: number;
    mrrMxn: number;
  }>;
  activeRaffle: Raffle;
  activeRosterPreview: {
    raffleId: string;
    eligibleCount: number;
    rosterHash: string;
    sampleFolios: Array<{
      folioCode: string;
      isPremiumEligible: boolean;
      source: string;
    }>;
  };
  raffles: Raffle[];
  members: AdminMemberRow[];
  payments: Payment[];
  messageLogs: MessageLog[];
  webhookEventsCount: number;
  integrations: IntegrationStatus;
  shabbatGuard: ShabbatGuardStatus;
}

interface DrawResultState {
  winner: {
    memberName: string;
    email: string;
    planName: string;
    folioCode: string;
    isPremiumUpgrade: boolean;
    prizeAwarded: string;
  };
  audit: {
    eligibleCount: number;
    drawSeed: string;
    drawHash: string;
    drawnAt: string;
  };
  notificationsSent: Array<{
    channel: string;
    recipient: string;
    status: string;
  }>;
}

interface AdminAuthState {
  authRequired: boolean;
  authenticated: boolean;
  mode: "protected" | "demo_open";
}

export function AdminDashboardClient({
  initialAuth,
}: {
  initialAuth: AdminAuthState;
}) {
  const [auth, setAuth] = useState<AdminAuthState>(initialAuth);
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(initialAuth.authenticated);
  const [tab, setTab] = useState<AdminTab>("sorteo");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Estado del ejecutor de sorteo
  const [drawSeed, setDrawSeed] = useState("");
  const [notifyWinner, setNotifyWinner] = useState(true);
  const [broadcastMembers, setBroadcastMembers] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawResult, setDrawResult] = useState<DrawResultState | null>(null);

  // Estado del formulario de nueva rifa
  const [raffleForm, setRaffleForm] = useState({
    cycleYm: "2027-04",
    monthLabel: "Abril 2027",
    title: "Brilla con Causa · Joya Certificada",
    description:
      "Participa automáticamente apoyando las actividades de Pésaj y Shabat en Or Israel.",
    standardPrize: "Joya de diseño certificada ($30,000 MXN)",
    premiumPrize: "Pieza de alta joyería certificada ($45,000 MXN)",
    estimatedValueMxn: "30000",
    sponsorName: "Joyería Comunitaria Tecamachalco",
    closesAt: "2027-04-28T20:00",
    status: "scheduled" as "active" | "scheduled",
  });
  const [savingRaffle, setSavingRaffle] = useState(false);

  // Estado del disparador de recordatorios
  const [reminderTemplate, setReminderTemplate] = useState<
    "raffle_reminder" | "payment_failed" | "monthly_folios" | "winner_announcement"
  >("raffle_reminder");
  const [reminderAudience, setReminderAudience] = useState<
    "all_active" | "past_due" | "all_members"
  >("all_active");
  const [channelWhatsapp, setChannelWhatsapp] = useState(true);
  const [channelEmail, setChannelEmail] = useState(true);
  const [respectShabbat, setRespectShabbat] = useState(true);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [simulatingMemberId, setSimulatingMemberId] = useState<string | null>(
    null
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        setAuth({
          authRequired: true,
          authenticated: false,
          mode: "protected",
        });
        setData(null);
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setData(json);
        if (json.adminAuth) {
          setAuth(json.adminAuth);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.authenticated) {
      loadOverview();
    }
  }, [auth.authenticated, loadOverview]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginError(json.error || "Contraseña incorrecta.");
        return;
      }
      setPasswordInput("");
      setAuth({
        authRequired: Boolean(json.authRequired),
        authenticated: true,
        mode: json.mode === "protected" ? "protected" : "demo_open",
      });
    } catch {
      setLoginError("No pudimos validar tu acceso. Intenta nuevamente.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleAdminLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      setData(null);
      setDrawResult(null);
      setAuth((prev) => ({
        ...prev,
        authenticated: !prev.authRequired,
      }));
    } finally {
      setLoggingOut(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleRunDraw(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setDrawing(true);
    try {
      const res = await fetch(
        `/api/admin/raffles/${data.activeRaffle.id}/draw`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            seed: drawSeed.trim() || undefined,
            notifyWinner,
            broadcastToMembers: broadcastMembers,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "No se pudo ejecutar el sorteo.");
        return;
      }
      setDrawResult(json);
      showToast(
        `Sorteo completado: ganador ${json.winner.folioCode} (${json.winner.memberName})`
      );
      await loadOverview();
    } finally {
      setDrawing(false);
    }
  }

  async function handleCreateRaffle(e: React.FormEvent) {
    e.preventDefault();
    setSavingRaffle(true);
    try {
      const res = await fetch("/api/admin/raffles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...raffleForm,
          estimatedValueMxn:
            Number.parseInt(raffleForm.estimatedValueMxn, 10) || 28000,
          closesAt: new Date(raffleForm.closesAt).toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Error guardando la rifa.");
        return;
      }
      showToast(`Rifa "${json.raffle.title}" guardada correctamente.`);
      await loadOverview();
    } finally {
      setSavingRaffle(false);
    }
  }

  async function handleSimulateMemberWebhook(
    row: AdminMemberRow,
    status: "approved" | "rejected"
  ) {
    if (!row.subscription) return;
    setSimulatingMemberId(row.id);
    try {
      const res = await fetch("/api/webhooks/mercadopago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "subscription_authorized_payment",
          action: status === "approved" ? "payment.approved" : "payment.rejected",
          status,
          sandbox_simulated: true,
          subscription_id: row.subscription.id,
          amount_mxn: row.amountMxn,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(
          status === "approved"
            ? `Cobro aprobado para ${row.fullName}. Folios: ${(json.foliosIssued || []).join(", ")}`
            : `Cobro marcado como rechazado para ${row.fullName}; alerta enviada por Kapso/Resend.`
        );
        await loadOverview();
      }
    } finally {
      setSimulatingMemberId(null);
    }
  }

  async function handleDispatchReminders(e: React.FormEvent) {
    e.preventDefault();
    setSendingReminders(true);
    try {
      const res = await fetch("/api/admin/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template: reminderTemplate,
          audience: reminderAudience,
          channels: { whatsapp: channelWhatsapp, email: channelEmail },
          respectShabbatGuard: respectShabbat,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Error enviando recordatorios.");
        return;
      }
      showToast(
        `Campaña procesada (${json.summary.targetedMembers} socios): ${json.summary.whatsappSent} WhatsApp, ${json.summary.emailSent} correos, ${json.summary.queuedShabbat} encolados por Shabat.`
      );
      await loadOverview();
    } finally {
      setSendingReminders(false);
    }
  }

  if (auth.authRequired && !auth.authenticated) {
    return (
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-20 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0B1F3A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C6922B]" />
            Acceso Privado · Comité Or Israel
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-[#0B1F3A]">
            Panel de Administración
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Ingresa la contraseña de administrador configurada para gestionar
            rifas mensuales, consultar el padrón de socios y ejecutar sorteos
            auditables SHA-256.
          </p>

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Contraseña de administrador
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15"
                />
              </div>
            </div>

            {loginError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn || !passwordInput}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#14335C] disabled:opacity-60"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verificando acceso...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 text-[#F2C96B]" />
                  Ingresar al Panel
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-24 text-slate-600">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0B1F3A]" />
        Cargando Panel de Administración...
      </div>
    );
  }

  if (!data) return null;

  const {
    metrics,
    planBreakdown,
    activeRaffle,
    activeRosterPreview,
    raffles,
    members,
    messageLogs,
    integrations,
    shabbatGuard,
  } = data;

  const filteredMembers = members.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.fullName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.planName.toLowerCase().includes(q) ||
      m.activeFolios.some((f) => f.toLowerCase().includes(q))
    );
  });

  const integrationPills = [
    { name: "Supabase", live: integrations.supabase },
    { name: "Mercado Pago", live: integrations.mercadopago },
    { name: "Kapso WhatsApp", live: integrations.kapso },
    { name: "xAI Grok", live: integrations.grok },
    { name: "Resend", live: integrations.resend },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A]/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0B1F3A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C6922B]" />
            Comité Or Israel México · Tecamachalco
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-[#0B1F3A] sm:text-3xl">
            Panel de Administración y Sorteos
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualizar métricas
          </button>
          {auth.authRequired && (
            <button
              type="button"
              onClick={handleAdminLogout}
              disabled={loggingOut}
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
          )}
        </div>
      </div>

      {/* Aviso de modo demo sin ADMIN_PASSWORD */}
      {!auth.authRequired && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>Modo Demo / Preview sin contraseña:</strong>{" "}
            <code>ADMIN_PASSWORD</code> no está configurada en el entorno.
            Antes de pasar a producción, define <code>ADMIN_PASSWORD</code> y{" "}
            <code>ADMIN_SESSION_SECRET</code> en Vercel para proteger{" "}
            <code>/admin</code> y <code>/api/admin/*</code>.
          </div>
        </div>
      )}

      {/* Estado de integraciones */}
      <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <span className="font-bold text-slate-500">Integraciones:</span>
        {integrationPills.map((item) => (
          <span
            key={item.name}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
              item.live
                ? "bg-emerald-50 text-emerald-800"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                item.live ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {item.name}: {item.live ? "Conectado" : "Modo Sandbox"}
          </span>
        ))}
      </div>

      {toast && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>MRR Bruto Mensual</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0B1F3A]">
            {formatMxn(metrics.mrrGrossMxn)}
          </div>
          <div className="mt-1 text-xs text-emerald-700">
            Neto estimado al shul: {formatMxn(metrics.estimatedNetToShulMxn)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Socios Activos</span>
            <Users className="h-4 w-4 text-[#0B1F3A]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0B1F3A]">
            {metrics.activeMembers}{" "}
            <span className="text-sm font-medium text-slate-400">
              / {metrics.totalMembers}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {planBreakdown
              .map((p) => `${p.slug.toUpperCase()}: ${p.activeCount}`)
              .join(" · ")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Folios del Ciclo Activo</span>
            <Ticket className="h-4 w-4 text-[#C6922B]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0B1F3A]">
            {metrics.activeFoliosCount}
          </div>
          <div className="mt-1 text-xs text-[#9A6E18]">
            {metrics.premiumFoliosCount} elegibles a Upgrade Kéter Premium
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pagos por Recuperar</span>
            <AlertCircle className="h-4 w-4 text-red-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-red-600">
            {metrics.pastDueMembers}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            MRR en riesgo: {formatMxn(metrics.atRiskMrrMxn)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "sorteo", label: "Ejecutor de Sorteo Transparente", icon: Dices },
          { id: "rifas", label: "Rifas y Premios del Mes", icon: Calendar },
          { id: "socios", label: "Socios y Pagos", icon: Users },
          { id: "mensajes", label: "Recordatorios (Kapso + Resend)", icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#0B1F3A] text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SORTEO AUDITABLE */}
      {tab === "sorteo" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
                  <Dices className="h-5 w-5 text-[#C6922B]" />
                  Auditor y Ejecutor del Sorteo · {activeRaffle.monthLabel}
                </h2>
                <p className="text-xs text-slate-500">{activeRaffle.title}</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                {activeRosterPreview.eligibleCount} folios en padrón
              </span>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                Huella criptográfica del padrón congelado (SHA-256)
              </div>
              <div className="mt-1.5 break-all font-mono-code text-xs text-[#0B1F3A]">
                {activeRosterPreview.rosterHash}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {activeRosterPreview.sampleFolios.map((f) => (
                  <span
                    key={f.folioCode}
                    className={`font-mono-code rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      f.isPremiumEligible
                        ? "bg-[#FDF6E3] text-[#9A6E18] border border-[#D4A039]/40"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    {f.folioCode}
                  </span>
                ))}
                {activeRosterPreview.eligibleCount > 12 && (
                  <span className="px-2 py-0.5 text-[11px] text-slate-500">
                    +{activeRosterPreview.eligibleCount - 12} más...
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handleRunDraw} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Semilla pública auditable (opcional — ej. últimos dígitos
                  Lotería Nacional)
                </label>
                <input
                  type="text"
                  value={drawSeed}
                  onChange={(e) => setDrawSeed(e.target.value)}
                  placeholder="Ej. LOTERIA-NACIONAL-2027-01-4829 (vacío = semilla aleatoria segura)"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono-code text-xs text-slate-900 outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-6">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={notifyWinner}
                    onChange={(e) => setNotifyWinner(e.target.checked)}
                    className="h-4 w-4 accent-[#0B1F3A]"
                  />
                  Notificar ganador por Kapso WhatsApp + Resend
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={broadcastMembers}
                    onChange={(e) => setBroadcastMembers(e.target.checked)}
                    className="h-4 w-4 accent-[#0B1F3A]"
                  />
                  Enviar resultado por correo a todos los socios
                </label>
              </div>

              <button
                type="submit"
                disabled={drawing || activeRosterPreview.eligibleCount === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B1F3A] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#14335C] disabled:opacity-50"
              >
                {drawing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Ejecutando sorteo verificable...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-[#F2C96B]" />
                    Ejecutar Sorteo Transparente Ahora
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0B1F3A]">
              <Trophy className="h-5 w-5 text-[#C6922B]" />
              Resultado y Acta del Sorteo
            </h3>

            {drawResult ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-[#D4A039]/50 bg-gradient-to-br from-[#0B1F3A] to-[#173A69] p-5 text-white">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#F2C96B]">
                    ¡Mazal Tov · Folio Ganador Oficial!
                  </div>
                  <div className="mt-2 font-mono-code text-3xl font-extrabold text-[#F6D587]">
                    {drawResult.winner.folioCode}
                  </div>
                  <div className="mt-2 text-lg font-bold">
                    {drawResult.winner.memberName}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
                    <span>{drawResult.winner.planName}</span>
                    {drawResult.winner.isPremiumUpgrade && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D4A039] px-2 py-0.5 text-[10px] font-bold text-[#071529]">
                        <Crown className="h-3 w-3" />
                        Upgrade Premium Aplicado
                      </span>
                    )}
                  </div>
                  <div className="mt-3 rounded-xl bg-white/10 p-3 text-xs font-semibold">
                    Premio otorgado: {drawResult.winner.prizeAwarded}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="font-bold text-[#0B1F3A]">
                    Registro de auditoría
                  </div>
                  <div className="mt-2 space-y-1 text-slate-600">
                    <div>
                      <strong>Folios participantes:</strong>{" "}
                      {drawResult.audit.eligibleCount}
                    </div>
                    <div>
                      <strong>Semilla:</strong>{" "}
                      <span className="font-mono-code">
                        {drawResult.audit.drawSeed}
                      </span>
                    </div>
                    <div className="break-all">
                      <strong>Hash final SHA-256:</strong>{" "}
                      <span className="font-mono-code text-[11px]">
                        {drawResult.audit.drawHash}
                      </span>
                    </div>
                    <div>
                      <strong>Notificaciones enviadas:</strong>{" "}
                      {drawResult.notificationsSent.length}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-xs leading-relaxed text-slate-600">
                Al ejecutar el sorteo se calcula{" "}
                <code className="font-mono-code">
                  SHA-256(rosterHash | semilla) mod totalFolios
                </code>
                , garantizando que cualquier miembro del comité pueda reproducir
                y verificar el folio ganador de forma independiente.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: RIFAS Y PREMIOS */}
      {tab === "rifas" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <h2 className="text-lg font-bold text-[#0B1F3A]">
              Calendario de Rifas Mensuales ({raffles.length})
            </h2>
            <div className="mt-4 space-y-3">
              {raffles.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-200 bg-[#FAFBFD] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-xs font-bold text-slate-500">
                        {r.cycleYm}
                      </span>
                      <span className="text-sm font-bold text-[#0B1F3A]">
                        {r.title}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        r.status === "active"
                          ? "bg-emerald-100 text-emerald-800"
                          : r.status === "drawn"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {r.status === "active"
                        ? "Activa"
                        : r.status === "drawn"
                          ? "Sorteada"
                          : "Programada"}
                    </span>
                  </div>
                  <div className="mt-2 grid gap-1 text-xs text-slate-600">
                    <div>
                      <strong>Premio estándar:</strong> {r.standardPrize}
                    </div>
                    <div className="text-[#9A6E18]">
                      <strong>Upgrade Kéter Premium:</strong> {r.premiumPrize}
                    </div>
                    <div className="text-slate-500">
                      Cierre: {formatDateEs(r.closesAt)} · Ref:{" "}
                      {formatMxn(r.estimatedValueMxn)} · Patrocinador:{" "}
                      {r.sponsorName}
                    </div>
                    {r.winnerFolioCode && (
                      <div className="mt-1 font-semibold text-emerald-700">
                        Ganador: {r.winnerFolioCode} — {r.winnerMemberName}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
              <Plus className="h-5 w-5 text-[#C6922B]" />
              Programar Nueva Rifa Mensual
            </h2>
            <form onSubmit={handleCreateRaffle} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600">
                    Ciclo (AAAA-MM)
                  </label>
                  <input
                    type="text"
                    required
                    value={raffleForm.cycleYm}
                    onChange={(e) =>
                      setRaffleForm((p) => ({ ...p, cycleYm: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-code"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600">
                    Mes visible
                  </label>
                  <input
                    type="text"
                    required
                    value={raffleForm.monthLabel}
                    onChange={(e) =>
                      setRaffleForm((p) => ({
                        ...p,
                        monthLabel: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600">
                  Título de la rifa
                </label>
                <input
                  type="text"
                  required
                  value={raffleForm.title}
                  onChange={(e) =>
                    setRaffleForm((p) => ({ ...p, title: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600">
                  Premio Estándar
                </label>
                <input
                  type="text"
                  required
                  value={raffleForm.standardPrize}
                  onChange={(e) =>
                    setRaffleForm((p) => ({
                      ...p,
                      standardPrize: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600">
                  Upgrade Kéter Premium
                </label>
                <input
                  type="text"
                  required
                  value={raffleForm.premiumPrize}
                  onChange={(e) =>
                    setRaffleForm((p) => ({
                      ...p,
                      premiumPrize: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600">
                    Valor estimado (MXN)
                  </label>
                  <input
                    type="number"
                    required
                    value={raffleForm.estimatedValueMxn}
                    onChange={(e) =>
                      setRaffleForm((p) => ({
                        ...p,
                        estimatedValueMxn: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600">Estado</label>
                  <select
                    value={raffleForm.status}
                    onChange={(e) =>
                      setRaffleForm((p) => ({
                        ...p,
                        status: e.target.value as "active" | "scheduled",
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    <option value="scheduled">Programada</option>
                    <option value="active">Activa ahora</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600">
                  Patrocinador del mes
                </label>
                <input
                  type="text"
                  required
                  value={raffleForm.sponsorName}
                  onChange={(e) =>
                    setRaffleForm((p) => ({
                      ...p,
                      sponsorName: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600">
                  Fecha y hora de cierre
                </label>
                <input
                  type="datetime-local"
                  required
                  value={raffleForm.closesAt}
                  onChange={(e) =>
                    setRaffleForm((p) => ({ ...p, closesAt: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <button
                type="submit"
                disabled={savingRaffle}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#14335C] disabled:opacity-60"
              >
                {savingRaffle ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Guardar Rifa Mensual
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: SOCIOS Y PAGOS */}
      {tab === "socios" && (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#0B1F3A]">
                Padrón de Socios y Simulador de Webhooks MP
              </h2>
              <p className="text-xs text-slate-500">
                Puedes probar en vivo el webhook de Mercado Pago (aprobado o
                rechazado) sobre cualquier socio.
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar socio, correo o folio..."
                className="rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0B1F3A]"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 font-semibold">Socio</th>
                  <th className="py-3 font-semibold">Plan</th>
                  <th className="py-3 font-semibold">Estado</th>
                  <th className="py-3 font-semibold">Folios ciclo</th>
                  <th className="py-3 font-semibold text-right">
                    Acciones Webhook MP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3">
                      <div className="font-bold text-[#0B1F3A]">
                        {row.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.email} · {row.phoneE164}
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="font-semibold text-slate-800">
                        {row.planName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatMxn(row.amountMxn)}/mes
                      </div>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          row.subscription?.status === "authorized"
                            ? "bg-emerald-100 text-emerald-800"
                            : row.subscription?.status === "past_due"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {row.subscription?.status ?? "pending"}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="font-bold text-[#0B1F3A]">
                        {row.activeFoliosCount} folio(s)
                      </div>
                      <div className="max-w-[200px] truncate font-mono-code text-[10px] text-slate-500">
                        {row.activeFolios.join(", ") || "—"}
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={simulatingMemberId === row.id}
                          onClick={() =>
                            handleSimulateMemberWebhook(row, "approved")
                          }
                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Aprobar cobro
                        </button>
                        <button
                          type="button"
                          disabled={simulatingMemberId === row.id}
                          onClick={() =>
                            handleSimulateMemberWebhook(row, "rejected")
                          }
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                        >
                          Simular rechazo
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: RECORDATORIOS Y MENSAJES */}
      {tab === "mensajes" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A]">
              <Send className="h-5 w-5 text-[#C6922B]" />
              Disparar Recordatorios (Kapso + Resend)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Envía plantillas aprobadas por WhatsApp y correos transaccionales
              respetando la Guardia Halájica de Shabat.
            </p>

            <form
              onSubmit={handleDispatchReminders}
              className="mt-4 space-y-4 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-600">
                  Plantilla a enviar
                </label>
                <select
                  value={reminderTemplate}
                  onChange={(e) =>
                    setReminderTemplate(
                      e.target.value as typeof reminderTemplate
                    )
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-medium"
                >
                  <option value="raffle_reminder">
                    Recordatorio de cierre de rifa (48h)
                  </option>
                  <option value="payment_failed">
                    Recuperación de pago rechazado (Dunning)
                  </option>
                  <option value="monthly_folios">
                    Reenvío de folios del mes
                  </option>
                  <option value="winner_announcement">
                    Anuncio de ganador del mes
                  </option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-600">
                  Segmento de destinatarios
                </label>
                <select
                  value={reminderAudience}
                  onChange={(e) =>
                    setReminderAudience(
                      e.target.value as typeof reminderAudience
                    )
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-medium"
                >
                  <option value="all_active">Solo socios activos</option>
                  <option value="past_due">
                    Socios con pago rechazado ({metrics.pastDueMembers})
                  </option>
                  <option value="all_members">
                    Todos los socios registrados ({metrics.totalMembers})
                  </option>
                </select>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="font-bold text-slate-700">Canales</div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={channelWhatsapp}
                    onChange={(e) => setChannelWhatsapp(e.target.checked)}
                    className="h-4 w-4 accent-[#0B1F3A]"
                  />
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp vía Kapso API
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={channelEmail}
                    onChange={(e) => setChannelEmail(e.target.checked)}
                    className="h-4 w-4 accent-[#0B1F3A]"
                  />
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                  Correo HTML vía Resend
                </label>
                <label className="flex items-center gap-2 pt-1 text-emerald-800">
                  <input
                    type="checkbox"
                    checked={respectShabbat}
                    onChange={(e) => setRespectShabbat(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  Respetar Guardia de Shabat ({shabbatGuard.localTimeLabel})
                </label>
              </div>

              <button
                type="submit"
                disabled={sendingReminders || (!channelWhatsapp && !channelEmail)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#14335C] disabled:opacity-50"
              >
                {sendingReminders ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Disparar Recordatorios Ahora
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <h2 className="text-lg font-bold text-[#0B1F3A]">
              Bitácora de Envíos WhatsApp y Correo ({messageLogs.length})
            </h2>
            <div className="mt-4 max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
              {messageLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-slate-200 bg-[#FAFBFD] p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          log.channel === "whatsapp"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {log.channel === "whatsapp" ? (
                          <MessageCircle className="h-3 w-3" />
                        ) : (
                          <Mail className="h-3 w-3" />
                        )}
                        {log.channel === "whatsapp" ? "Kapso WA" : "Resend"}
                      </span>
                      <span className="font-bold text-[#0B1F3A]">
                        {log.memberName}
                      </span>
                      <span className="font-mono-code text-[10px] text-slate-500">
                        {log.recipient}
                      </span>
                    </div>
                    <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {log.status}
                    </span>
                  </div>
                  <div className="mt-1.5 font-semibold text-slate-800">
                    {log.subjectOrTitle}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                    {log.preview}
                  </p>
                  <div className="mt-1.5 text-[10px] text-slate-400">
                    {formatDateTimeEs(log.createdAt)} · Plantilla: {log.template}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
