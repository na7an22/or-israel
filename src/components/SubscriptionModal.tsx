"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Gift,
  Loader2,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatMxn } from "@/lib/format";
import type { Plan } from "@/lib/types";

interface SubscriptionModalProps {
  plan: Plan | null;
  initialReferralCode?: string;
  onClose: () => void;
  onCompleted?: () => void;
}

interface CheckoutState {
  mode: "live" | "sandbox";
  memberId: string;
  subscriptionId: string;
  mpPreapprovalId: string;
  initPoint: string;
  referralApplied: string | null;
}

interface WebhookConfirmation {
  foliosIssued: string[];
  referralBonuses: Array<{ memberName: string; folio: string }>;
}

export function SubscriptionModal({
  plan,
  initialReferralCode = "",
  onClose,
  onCompleted,
}: SubscriptionModalProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<CheckoutState | null>(null);
  const [confirmation, setConfirmation] = useState<WebhookConfirmation | null>(
    null
  );

  useEffect(() => {
    setReferralCode(initialReferralCode);
  }, [initialReferralCode]);

  useEffect(() => {
    setError(null);
    setCheckout(null);
    setConfirmation(null);
  }, [plan?.slug]);

  if (!plan) return null;

  async function handleCreateCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!plan) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          planSlug: plan.slug,
          referralCode: referralCode.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Revisa los datos ingresados.");
        return;
      }

      if (data.mode === "live" && data.initPoint) {
        window.location.href = data.initPoint;
        return;
      }

      setCheckout({
        mode: data.mode,
        memberId: data.memberId,
        subscriptionId: data.subscriptionId,
        mpPreapprovalId: data.mpPreapprovalId,
        initPoint: data.initPoint,
        referralApplied: data.referralApplied,
      });
    } catch {
      setError("No pudimos conectar con el servidor. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateApprovedPayment() {
    if (!checkout || !plan) return;
    setSimulating(true);
    setError(null);

    try {
      const res = await fetch("/api/webhooks/mercadopago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "subscription_authorized_payment",
          action: "payment.approved",
          status: "approved",
          sandbox_simulated: true,
          subscription_id: checkout.subscriptionId,
          preapproval_id: checkout.mpPreapprovalId,
          amount_mxn: plan.amountMxn,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error confirmando pago en sandbox.");
        return;
      }
      setConfirmation({
        foliosIssued: data.foliosIssued || [],
        referralBonuses: data.referralBonuses || [],
      });
      onCompleted?.();
    } catch {
      setError("No se pudo procesar la confirmación sandbox.");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-[#0B1F3A] to-[#153562] px-6 py-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D4A039]/20 px-3 py-1 text-xs font-semibold text-[#F6D587]">
            <Sparkles className="h-3.5 w-3.5" />
            {plan.isPremium
              ? "Plan con Upgrade Premium"
              : "Suscripción Mensual Automática"}
          </div>
          <h3 className="mt-2 text-xl font-bold">{plan.name}</h3>
          <p className="mt-1 text-sm text-slate-200">
            {formatMxn(plan.amountMxn)} MXN/mes · {plan.ticketsPerMonth}{" "}
            {plan.ticketsPerMonth === 1 ? "folio automático" : "folios automáticos"} cada mes
          </p>
        </div>

        <div className="p-6">
          {!checkout && !confirmation && (
            <form onSubmit={handleCreateCheckout} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Moisés Levy"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@correo.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    WhatsApp (10 dígitos)
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="55 1234 5678"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Código de referido (opcional · +1 folio extra para ambos)
                </label>
                <div className="relative mt-1.5">
                  <Gift className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#C6922B]" />
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) =>
                      setReferralCode(e.target.value.toUpperCase())
                    }
                    placeholder="Ej. DAVID27"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 font-mono-code text-sm uppercase text-slate-900 outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Cobro seguro en MXN vía <strong>Mercado Pago México</strong>{" "}
                    (crédito, débito o saldo MP). Puedes pausar o cancelar tu
                    suscripción cuando desees.
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#14335C] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generando suscripción en Mercado Pago...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Continuar a Mercado Pago ({formatMxn(plan.amountMxn)}/mes)
                  </>
                )}
              </button>
            </form>
          )}

          {checkout && !confirmation && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Modo Sandbox de Mercado Pago Activo
                </div>
                <p className="mt-1 text-sm text-amber-900">
                  No se detectó <code>MERCADOPAGO_ACCESS_TOKEN</code> en{" "}
                  <code>.env</code>. Se creó tu pre-aprobación local{" "}
                  <span className="font-mono-code font-semibold">
                    {checkout.mpPreapprovalId}
                  </span>{" "}
                  para que pruebes el flujo completo de webhook y emisión
                  automática de folios.
                </p>
                {checkout.referralApplied && (
                  <p className="mt-2 text-xs font-semibold text-emerald-800">
                    Código de referido aplicado ({checkout.referralApplied}): al
                    aprobarse el pago recibirás +1 folio extra.
                  </p>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleSimulateApprovedPayment}
                disabled={simulating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {simulating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Procesando webhook y emitiendo folios...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmar pago aprobado en Sandbox
                  </>
                )}
              </button>
            </div>
          )}

          {confirmation && checkout && (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    ¡Mazal Tov! Tu suscripción quedó activa
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                    El webhook idempotente de Mercado Pago aprobó tu aportación,
                    generó tus folios del mes y registró tu confirmación por
                    Kapso WhatsApp y Resend.
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <Ticket className="h-3.5 w-3.5 text-[#C6922B]" />
                  Tus folios emitidos ({confirmation.foliosIssued.length})
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {confirmation.foliosIssued.map((folio) => (
                    <span
                      key={folio}
                      className="font-mono-code rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-sm font-bold text-[#F5D380]"
                    >
                      {folio}
                    </span>
                  ))}
                </div>
                {confirmation.referralBonuses.length > 0 && (
                  <p className="mt-2 text-xs text-emerald-700">
                    Bono de referido acreditado también a{" "}
                    <strong>{confirmation.referralBonuses[0].memberName}</strong>{" "}
                    ({confirmation.referralBonuses[0].folio}).
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Link
                  href={`/mi-cuenta?memberId=${checkout.memberId}`}
                  onClick={onClose}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14335C]"
                >
                  Ir a mi Portal de Socio
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
