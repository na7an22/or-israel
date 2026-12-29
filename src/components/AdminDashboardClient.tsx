"use client";

import { AnimatePresence, motion } from "framer-motion";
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
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  AnimatedCounter,
  EDITORIAL_EASE,
  StaggerGroup,
  StaggerItem,
} from "@/components/motion-primitives";
import { OrIsraelLogo } from "@/components/or-israel-logo";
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

const ADMIN_TABS = [
  { id: "sorteo" as const, label: "Sorteo Transparente", icon: Dices },
  { id: "rifas" as const, label: "Rifas y Premios", icon: Calendar },
  { id: "socios" as const, label: "Socios y Pagos", icon: Users },
  { id: "mensajes" as const, label: "Recordatorios", icon: Bell },
];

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

  const [drawSeed, setDrawSeed] = useState("");
  const [notifyWinner, setNotifyWinner] = useState(true);
  const [broadcastMembers, setBroadcastMembers] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawResult, setDrawResult] = useState<DrawResultState | null>(null);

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

  const [reminderTemplate, setReminderTemplate] = useState<
    | "raffle_reminder"
    | "payment_failed"
    | "monthly_folios"
    | "winner_announcement"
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
          action:
            status === "approved" ? "payment.approved" : "payment.rejected",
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
      <div className="mx-auto flex max-w-md flex-col justify-center px-5 py-20 sm:px-6 sm:py-28">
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
            subtitle="Acceso Privado · Comité"
          />

          <div className="mt-7 h-px bg-[#09172A]/[0.07]" />

          <h1 className="font-serif-editorial mt-7 text-3xl font-normal tracking-[-0.02em] text-[#09172A]">
            Panel de{" "}
            <span className="italic text-[#9A7426]">Administración</span>
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#5C6675]">
            Ingresa la contraseña de administrador configurada para gestionar
            rifas mensuales, consultar el padrón de socios y ejecutar sorteos
            auditables SHA-256.
          </p>

          <form onSubmit={handleAdminLogin} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#5C6675]"
              >
                Contraseña de administrador
              </label>
              <div className="relative mt-2">
                <KeyRound className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#808B9A]" />
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 py-3 pl-10 pr-4 text-sm text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white"
                />
              </div>
            </div>

            {loginError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200/80 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loginError}
              </div>
            )}

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              disabled={loggingIn || !passwordInput}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#09172A] px-5 py-3.5 text-sm font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-55"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verificando acceso...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 text-[#D8B76A]" />
                  Ingresar al Panel
                </>
              )}
            </motion.button>
          </form>
        </motion.div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="mx-auto flex max-w-7xl items-center justify-center px-5 py-28 text-sm text-[#5C6675]">
        <Loader2 className="mr-2.5 h-4 w-4 animate-spin text-[#9A7426]" />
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

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-xs text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white";

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <OrIsraelLogo
            variant="dark"
            size="sm"
            showSubtitle
            subtitle="Comité Or Israel · Tecamachalco"
          />
          <h1 className="font-serif-editorial mt-4 text-3xl font-normal tracking-[-0.02em] text-[#09172A] sm:text-4xl">
            Panel de Administración y{" "}
            <span className="italic text-[#9A7426]">Sorteos</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-2 rounded-full border border-[#09172A]/[0.1] bg-white px-4 py-2 text-xs font-medium text-[#09172A] transition hover:border-[#09172A]/30 hover:bg-[#FAF8F3]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Actualizar métricas
          </button>
          {auth.authRequired && (
            <button
              type="button"
              onClick={handleAdminLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-2 rounded-full border border-red-200/80 bg-red-50/70 px-4 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
          )}
        </div>
      </div>

      {/* Aviso de modo demo sin ADMIN_PASSWORD */}
      {!auth.authRequired && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#C49B45]/35 bg-[#FBF6EA] px-4 py-3.5 text-xs text-[#4C3B1A]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7426]" />
          <div>
            <strong className="font-semibold text-[#09172A]">
              Modo Demo / Preview sin contraseña:
            </strong>{" "}
            <code>ADMIN_PASSWORD</code> no está configurada en el entorno.
            Antes de pasar a producción, define <code>ADMIN_PASSWORD</code> y{" "}
            <code>ADMIN_SESSION_SECRET</code> en Vercel para proteger{" "}
            <code>/admin</code> y <code>/api/admin/*</code>.
          </div>
        </div>
      )}

      {/* Estado de integraciones */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#09172A]/[0.08] bg-white px-5 py-3 text-xs">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#808B9A]">
          Integraciones
        </span>
        <span className="h-3.5 w-px bg-[#09172A]/[0.1]" />
        {integrationPills.map((item) => (
          <span
            key={item.name}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              item.live
                ? "bg-emerald-50 text-emerald-800"
                : "bg-[#F6EFE0] text-[#8E6C23]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                item.live ? "bg-emerald-500" : "bg-[#C49B45]"
              }`}
            />
            {item.name}: {item.live ? "Conectado" : "Sandbox"}
          </span>
        ))}
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key="admin-toast"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/80 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Cards */}
      <StaggerGroup className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <div className="rounded-[22px] border border-[#09172A]/[0.08] bg-white p-6">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-[#647080]">
              <span>MRR Bruto Mensual</span>
              <DollarSign className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="font-serif-editorial mt-3 text-3xl font-normal text-[#09172A]">
              <AnimatedCounter
                value={metrics.mrrGrossMxn}
                format={(v) => formatMxn(v)}
              />
            </div>
            <div className="mt-1.5 text-xs text-emerald-800">
              Neto al shul: {formatMxn(metrics.estimatedNetToShulMxn)}
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="rounded-[22px] border border-[#09172A]/[0.08] bg-white p-6">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-[#647080]">
              <span>Socios Activos</span>
              <Users className="h-4 w-4 text-[#09172A]" />
            </div>
            <div className="font-serif-editorial mt-3 text-3xl font-normal text-[#09172A]">
              <AnimatedCounter value={metrics.activeMembers} />{" "}
              <span className="font-sans text-sm font-normal text-[#808B9A]">
                / {metrics.totalMembers}
              </span>
            </div>
            <div className="mt-1.5 text-xs text-[#647080]">
              {planBreakdown
                .map((p) => `${p.slug.toUpperCase()}: ${p.activeCount}`)
                .join(" · ")}
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="rounded-[22px] border border-[#09172A]/[0.08] bg-white p-6">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-[#647080]">
              <span>Folios del Ciclo</span>
              <Ticket className="h-4 w-4 text-[#9A7426]" />
            </div>
            <div className="font-serif-editorial mt-3 text-3xl font-normal text-[#09172A]">
              <AnimatedCounter value={metrics.activeFoliosCount} />
            </div>
            <div className="mt-1.5 text-xs text-[#9A7426]">
              {metrics.premiumFoliosCount} elegibles a Upgrade Kéter
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="rounded-[22px] border border-[#09172A]/[0.08] bg-white p-6">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-[#647080]">
              <span>Por Recuperar</span>
              <AlertCircle className="h-4 w-4 text-red-600" />
            </div>
            <div className="font-serif-editorial mt-3 text-3xl font-normal text-red-700">
              <AnimatedCounter value={metrics.pastDueMembers} />
            </div>
            <div className="mt-1.5 text-xs text-[#647080]">
              MRR en riesgo: {formatMxn(metrics.atRiskMrrMxn)}
            </div>
          </div>
        </StaggerItem>
      </StaggerGroup>

      {/* Tabs with smooth layoutId indicator */}
      <div className="mt-9 flex flex-wrap gap-1.5 border-b border-[#09172A]/[0.09] pb-3.5">
        {ADMIN_TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                active
                  ? "text-[#FAF8F3]"
                  : "text-[#5C6675] hover:bg-[#09172A]/[0.04] hover:text-[#09172A]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-active-tab-pill"
                  transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                  className="absolute inset-0 rounded-full bg-[#09172A]"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* TAB 1: SORTEO AUDITABLE */}
        {tab === "sorteo" && (
          <motion.div
            key="tab-sorteo"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className="mt-7 grid gap-6 lg:grid-cols-12"
          >
            <div className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
                    <Dices className="h-5 w-5 text-[#9A7426]" />
                    Auditor del Sorteo · {activeRaffle.monthLabel}
                  </h2>
                  <p className="mt-1 text-xs text-[#647080]">
                    {activeRaffle.title}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-800">
                  {activeRosterPreview.eligibleCount} folios en padrón
                </span>
              </div>

              <div className="mt-6 rounded-2xl border border-[#09172A]/[0.08] bg-[#F8F6F1] p-5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#647080]">
                  <Lock className="h-3.5 w-3.5 text-emerald-700" />
                  Huella criptográfica del padrón congelado (SHA-256)
                </div>
                <div className="font-mono-code mt-2 break-all text-xs text-[#09172A]">
                  {activeRosterPreview.rosterHash}
                </div>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {activeRosterPreview.sampleFolios.map((f) => (
                    <span
                      key={f.folioCode}
                      className={`font-mono-code rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        f.isPremiumEligible
                          ? "border border-[#C49B45]/40 bg-[#F6EFE0] text-[#8E6C23]"
                          : "border border-[#09172A]/[0.08] bg-white text-[#4D596A]"
                      }`}
                    >
                      {f.folioCode}
                    </span>
                  ))}
                  {activeRosterPreview.eligibleCount > 12 && (
                    <span className="px-2 py-0.5 text-[11px] text-[#808B9A]">
                      +{activeRosterPreview.eligibleCount - 12} más...
                    </span>
                  )}
                </div>
              </div>

              <form onSubmit={handleRunDraw} className="mt-6 space-y-5">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C6675]">
                    Semilla pública auditable (opcional — ej. Lotería Nacional)
                  </label>
                  <input
                    type="text"
                    value={drawSeed}
                    onChange={(e) => setDrawSeed(e.target.value)}
                    placeholder="Ej. LOTERIA-NACIONAL-2027-01-4829 (vacío = aleatoria segura)"
                    className={`${inputClass} font-mono-code`}
                  />
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#4D596A]">
                    <input
                      type="checkbox"
                      checked={notifyWinner}
                      onChange={(e) => setNotifyWinner(e.target.checked)}
                      className="h-4 w-4 accent-[#09172A]"
                    />
                    Notificar ganador por Kapso + Resend
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#4D596A]">
                    <input
                      type="checkbox"
                      checked={broadcastMembers}
                      onChange={(e) => setBroadcastMembers(e.target.checked)}
                      className="h-4 w-4 accent-[#09172A]"
                    />
                    Enviar resultado por correo a socios
                  </label>
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.985 }}
                  disabled={drawing || activeRosterPreview.eligibleCount === 0}
                  className="inline-flex items-center gap-2 rounded-full bg-[#09172A] px-6 py-3 text-sm font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-50"
                >
                  {drawing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Ejecutando sorteo verificable...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 text-[#D8B76A]" />
                      Ejecutar Sorteo Transparente Ahora
                    </>
                  )}
                </motion.button>
              </form>
            </div>

            <div className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-5">
              <h3 className="font-serif-editorial flex items-center gap-2 text-xl font-normal text-[#09172A]">
                <Trophy className="h-5 w-5 text-[#9A7426]" />
                Resultado y Acta del Sorteo
              </h3>

              {drawResult ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
                  className="mt-5 space-y-4"
                >
                  <div className="bg-or-hero rounded-2xl border border-[#D8B76A]/40 p-6 text-[#FAF8F3]">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E2C57C]">
                      ¡Mazal Tov · Folio Ganador Oficial!
                    </div>
                    <div className="font-mono-code mt-2.5 text-3xl font-semibold text-[#E2C57C]">
                      {drawResult.winner.folioCode}
                    </div>
                    <div className="font-serif-editorial mt-2 text-2xl font-normal text-white">
                      {drawResult.winner.memberName}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span>{drawResult.winner.planName}</span>
                      {drawResult.winner.isPremiumUpgrade && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#D8B76A] px-2.5 py-0.5 text-[10px] font-semibold text-[#06101E]">
                          <Crown className="h-3 w-3" />
                          Upgrade Premium
                        </span>
                      )}
                    </div>
                    <div className="mt-4 rounded-xl border border-white/[0.1] bg-white/[0.06] p-3 text-xs font-medium text-slate-100">
                      Premio otorgado: {drawResult.winner.prizeAwarded}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#09172A]/[0.08] bg-[#F8F6F1] p-4 text-xs">
                    <div className="font-semibold text-[#09172A]">
                      Registro de auditoría
                    </div>
                    <div className="mt-2.5 space-y-1.5 text-[#5C6675]">
                      <div>
                        <strong className="text-[#09172A]">
                          Folios participantes:
                        </strong>{" "}
                        {drawResult.audit.eligibleCount}
                      </div>
                      <div>
                        <strong className="text-[#09172A]">Semilla:</strong>{" "}
                        <span className="font-mono-code">
                          {drawResult.audit.drawSeed}
                        </span>
                      </div>
                      <div className="break-all">
                        <strong className="text-[#09172A]">
                          Hash final SHA-256:
                        </strong>{" "}
                        <span className="font-mono-code text-[11px]">
                          {drawResult.audit.drawHash}
                        </span>
                      </div>
                      <div>
                        <strong className="text-[#09172A]">
                          Notificaciones enviadas:
                        </strong>{" "}
                        {drawResult.notificationsSent.length}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[#09172A]/[0.14] bg-[#F8F6F1] p-6 text-xs leading-relaxed text-[#5C6675]">
                  Al ejecutar el sorteo se calcula{" "}
                  <code className="font-mono-code text-[#09172A]">
                    SHA-256(rosterHash | semilla) mod totalFolios
                  </code>
                  , garantizando que cualquier miembro del comité pueda
                  reproducir y verificar el folio ganador de forma
                  independiente.
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 2: RIFAS Y PREMIOS */}
        {tab === "rifas" && (
          <motion.div
            key="tab-rifas"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className="mt-7 grid gap-6 lg:grid-cols-12"
          >
            <div className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-7">
              <h2 className="font-serif-editorial text-2xl font-normal text-[#09172A]">
                Calendario de Rifas ({raffles.length})
              </h2>
              <div className="mt-5 space-y-3.5">
                {raffles.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#09172A]/[0.08] bg-[#FAF8F3] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-code text-xs text-[#808B9A]">
                          {r.cycleYm}
                        </span>
                        <span className="text-sm font-semibold text-[#09172A]">
                          {r.title}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          r.status === "active"
                            ? "bg-emerald-50 text-emerald-800"
                            : r.status === "drawn"
                              ? "bg-[#09172A]/[0.08] text-[#09172A]"
                              : "bg-[#EFEAE0] text-[#5C6675]"
                        }`}
                      >
                        {r.status === "active"
                          ? "Activa"
                          : r.status === "drawn"
                            ? "Sorteada"
                            : "Programada"}
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[#4D596A]">
                      <div>
                        <strong className="font-medium text-[#09172A]">
                          Premio estándar:
                        </strong>{" "}
                        {r.standardPrize}
                      </div>
                      <div className="text-[#9A7426]">
                        <strong className="font-medium">
                          Upgrade Kéter Premium:
                        </strong>{" "}
                        {r.premiumPrize}
                      </div>
                      <div className="text-[#808B9A]">
                        Cierre: {formatDateEs(r.closesAt)} · Ref:{" "}
                        {formatMxn(r.estimatedValueMxn)} · {r.sponsorName}
                      </div>
                      {r.winnerFolioCode && (
                        <div className="pt-1 font-medium text-emerald-800">
                          Ganador: {r.winnerFolioCode} — {r.winnerMemberName}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-5">
              <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
                <Plus className="h-5 w-5 text-[#9A7426]" />
                Programar Nueva Rifa
              </h2>
              <form
                onSubmit={handleCreateRaffle}
                className="mt-5 space-y-3.5 text-xs"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium text-[#5C6675]">
                      Ciclo (AAAA-MM)
                    </label>
                    <input
                      type="text"
                      required
                      value={raffleForm.cycleYm}
                      onChange={(e) =>
                        setRaffleForm((p) => ({
                          ...p,
                          cycleYm: e.target.value,
                        }))
                      }
                      className={`${inputClass} font-mono-code`}
                    />
                  </div>
                  <div>
                    <label className="font-medium text-[#5C6675]">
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
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="font-medium text-[#5C6675]">
                    Título de la rifa
                  </label>
                  <input
                    type="text"
                    required
                    value={raffleForm.title}
                    onChange={(e) =>
                      setRaffleForm((p) => ({ ...p, title: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="font-medium text-[#5C6675]">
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
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="font-medium text-[#5C6675]">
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
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium text-[#5C6675]">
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
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="font-medium text-[#5C6675]">Estado</label>
                    <select
                      value={raffleForm.status}
                      onChange={(e) =>
                        setRaffleForm((p) => ({
                          ...p,
                          status: e.target.value as "active" | "scheduled",
                        }))
                      }
                      className={inputClass}
                    >
                      <option value="scheduled">Programada</option>
                      <option value="active">Activa ahora</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-medium text-[#5C6675]">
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
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="font-medium text-[#5C6675]">
                    Fecha y hora de cierre
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={raffleForm.closesAt}
                    onChange={(e) =>
                      setRaffleForm((p) => ({ ...p, closesAt: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={savingRaffle}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#09172A] px-5 py-3 text-xs font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-60"
                >
                  {savingRaffle ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 text-[#D8B76A]" />
                  )}
                  Guardar Rifa Mensual
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}

        {/* TAB 3: SOCIOS Y PAGOS */}
        {tab === "socios" && (
          <motion.div
            key="tab-socios"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className="mt-7 rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-serif-editorial text-2xl font-normal text-[#09172A]">
                  Padrón de Socios y Webhooks MP
                </h2>
                <p className="mt-1 text-xs text-[#647080]">
                  Prueba en vivo el webhook de Mercado Pago (aprobado o
                  rechazado) sobre cualquier socio.
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#808B9A]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar socio, correo o folio..."
                  className="rounded-full border border-[#09172A]/[0.12] bg-[#F8F6F1] py-2 pl-9 pr-4 text-xs text-[#09172A] outline-none transition placeholder:text-[#808B9A] focus:border-[#09172A] focus:bg-white"
                />
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#09172A]/[0.08] text-[#808B9A]">
                    <th className="py-3 font-medium">Socio</th>
                    <th className="py-3 font-medium">Plan</th>
                    <th className="py-3 font-medium">Estado</th>
                    <th className="py-3 font-medium">Folios ciclo</th>
                    <th className="py-3 text-right font-medium">
                      Acciones Webhook MP
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#09172A]/[0.06]">
                  {filteredMembers.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#FAF8F3]/70"
                    >
                      <td className="py-3.5">
                        <div className="font-semibold text-[#09172A]">
                          {row.fullName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#808B9A]">
                          {row.email} · {row.phoneE164}
                        </div>
                      </td>
                      <td className="py-3.5">
                        <div className="font-medium text-[#09172A]">
                          {row.planName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#808B9A]">
                          {formatMxn(row.amountMxn)}/mes
                        </div>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            row.subscription?.status === "authorized"
                              ? "bg-emerald-50 text-emerald-800"
                              : row.subscription?.status === "past_due"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {row.subscription?.status ?? "pending"}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <div className="font-semibold text-[#09172A]">
                          {row.activeFoliosCount} folio(s)
                        </div>
                        <div className="max-w-[200px] truncate font-mono-code text-[10px] text-[#808B9A]">
                          {row.activeFolios.join(", ") || "—"}
                        </div>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={simulatingMemberId === row.id}
                            onClick={() =>
                              handleSimulateMemberWebhook(row, "approved")
                            }
                            className="rounded-full bg-emerald-700 px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50"
                          >
                            Aprobar cobro
                          </button>
                          <button
                            type="button"
                            disabled={simulatingMemberId === row.id}
                            onClick={() =>
                              handleSimulateMemberWebhook(row, "rejected")
                            }
                            className="rounded-full border border-red-200 bg-red-50/70 px-3 py-1.5 text-[11px] font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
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
          </motion.div>
        )}

        {/* TAB 4: RECORDATORIOS Y MENSAJES */}
        {tab === "mensajes" && (
          <motion.div
            key="tab-mensajes"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className="mt-7 grid gap-6 lg:grid-cols-12"
          >
            <div className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-5">
              <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-normal text-[#09172A]">
                <Send className="h-5 w-5 text-[#9A7426]" />
                Disparar Recordatorios
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#647080]">
                Envía plantillas por Kapso WhatsApp y Resend respetando la
                Guardia Halájica de Shabat.
              </p>

              <form
                onSubmit={handleDispatchReminders}
                className="mt-5 space-y-4 text-xs"
              >
                <div>
                  <label className="font-medium text-[#5C6675]">
                    Plantilla a enviar
                  </label>
                  <select
                    value={reminderTemplate}
                    onChange={(e) =>
                      setReminderTemplate(
                        e.target.value as typeof reminderTemplate
                      )
                    }
                    className={inputClass}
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
                  <label className="font-medium text-[#5C6675]">
                    Segmento de destinatarios
                  </label>
                  <select
                    value={reminderAudience}
                    onChange={(e) =>
                      setReminderAudience(
                        e.target.value as typeof reminderAudience
                      )
                    }
                    className={inputClass}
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

                <div className="space-y-2.5 rounded-2xl border border-[#09172A]/[0.08] bg-[#F8F6F1] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#647080]">
                    Canales
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-[#09172A]">
                    <input
                      type="checkbox"
                      checked={channelWhatsapp}
                      onChange={(e) => setChannelWhatsapp(e.target.checked)}
                      className="h-4 w-4 accent-[#09172A]"
                    />
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                    WhatsApp vía Kapso API
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[#09172A]">
                    <input
                      type="checkbox"
                      checked={channelEmail}
                      onChange={(e) => setChannelEmail(e.target.checked)}
                      className="h-4 w-4 accent-[#09172A]"
                    />
                    <Mail className="h-3.5 w-3.5 text-[#09172A]" />
                    Correo HTML vía Resend
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-emerald-800">
                    <input
                      type="checkbox"
                      checked={respectShabbat}
                      onChange={(e) => setRespectShabbat(e.target.checked)}
                      className="h-4 w-4 accent-emerald-700"
                    />
                    Respetar Guardia de Shabat ({shabbatGuard.localTimeLabel})
                  </label>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={
                    sendingReminders || (!channelWhatsapp && !channelEmail)
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#09172A] px-5 py-3 text-xs font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-50"
                >
                  {sendingReminders ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-[#D8B76A]" />
                  )}
                  Disparar Recordatorios Ahora
                </motion.button>
              </form>
            </div>

            <div className="rounded-[26px] border border-[#09172A]/[0.08] bg-white p-7 lg:col-span-7">
              <h2 className="font-serif-editorial text-2xl font-normal text-[#09172A]">
                Bitácora de Envíos ({messageLogs.length})
              </h2>
              <div className="mt-5 max-h-[480px] space-y-3 overflow-y-auto pr-1">
                {messageLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-[#09172A]/[0.08] bg-[#FAF8F3] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            log.channel === "whatsapp"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-[#09172A]/[0.07] text-[#09172A]"
                          }`}
                        >
                          {log.channel === "whatsapp" ? (
                            <MessageCircle className="h-3 w-3" />
                          ) : (
                            <Mail className="h-3 w-3" />
                          )}
                          {log.channel === "whatsapp" ? "Kapso WA" : "Resend"}
                        </span>
                        <span className="font-semibold text-[#09172A]">
                          {log.memberName}
                        </span>
                        <span className="font-mono-code text-[10px] text-[#808B9A]">
                          {log.recipient}
                        </span>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#5C6675]">
                        {log.status}
                      </span>
                    </div>
                    <div className="mt-2 font-medium text-[#09172A]">
                      {log.subjectOrTitle}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5C6675]">
                      {log.preview}
                    </p>
                    <div className="mt-2 text-[10px] text-[#808B9A]">
                      {formatDateTimeEs(log.createdAt)} · Plantilla:{" "}
                      {log.template}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
