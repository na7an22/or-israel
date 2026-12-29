"use client";

import { AnimatePresence, motion } from "framer-motion";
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
import Link from "next/link";
import { useEffect, useState } from "react";
import { EDITORIAL_EASE } from "@/components/motion-primitives";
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

  useEffect(() => {
    if (!plan) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [plan, onClose]);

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
    <AnimatePresence>
      {plan && (
        <motion.div
          key="subscription-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06101E]/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-plan-title"
        >
          <motion.div
            key="subscription-modal-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
            className="relative w-full max-w-lg overflow-hidden rounded-[28px] border border-[#09172A]/[0.1] bg-[#FAF8F3] shadow-[0_32px_80px_-20px_rgba(6,16,30,0.45)]"
          >
            <div className="relative border-b border-white/[0.08] bg-[#09172A] px-7 py-6 text-[#FAF8F3]">
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#D8B76A]">
                <Sparkles className="h-3.5 w-3.5" />
                {plan.isPremium
                  ? "Membresía con Upgrade Premium"
                  : "Suscripción Mensual Automática"}
              </div>
              <h3
                id="modal-plan-title"
                className="font-serif-editorial mt-2 text-2xl font-medium tracking-tight text-white"
              >
                {plan.name}
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                {formatMxn(plan.amountMxn)} MXN / mes · {plan.ticketsPerMonth}{" "}
                {plan.ticketsPerMonth === 1
                  ? "folio automático"
                  : "folios automáticos"}{" "}
                cada mes
              </p>
            </div>

            <div className="bg-white p-7">
              <AnimatePresence mode="wait">
                {!checkout && !confirmation && (
                  <motion.form
                    key="checkout-form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                    onSubmit={handleCreateCheckout}
                    className="space-y-4"
                  >
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C6675]">
                        Nombre completo
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ej. Moisés Levy"
                        className="mt-1.5 w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C6675]">
                          Correo electrónico
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nombre@correo.com"
                          className="mt-1.5 w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C6675]">
                          WhatsApp (10 dígitos)
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="55 1234 5678"
                          className="mt-1.5 w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C6675]">
                        Código de referido (opcional · +1 folio extra)
                      </label>
                      <div className="relative mt-1.5">
                        <Gift className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#9A7426]" />
                        <input
                          type="text"
                          value={referralCode}
                          onChange={(e) =>
                            setReferralCode(e.target.value.toUpperCase())
                          }
                          placeholder="Ej. DAVID27"
                          className="font-mono-code w-full rounded-xl border border-[#09172A]/[0.12] bg-[#FAF8F3]/60 py-2.5 pl-10 pr-3.5 text-sm uppercase text-[#09172A] outline-none transition placeholder:text-[#96A0AD] focus:border-[#09172A] focus:bg-white"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="rounded-xl border border-red-200/80 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-700">
                        {error}
                      </div>
                    )}

                    <div className="rounded-2xl border border-[#09172A]/[0.07] bg-[#F8F6F1] p-3.5 text-xs leading-relaxed text-[#4D596A]">
                      <div className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>
                          Cobro seguro en MXN vía{" "}
                          <strong className="font-semibold text-[#09172A]">
                            Mercado Pago México
                          </strong>{" "}
                          (crédito, débito o saldo MP). Puedes pausar o cancelar
                          cuando desees.
                        </span>
                      </div>
                    </div>

                    <motion.button
                      type="submit"
                      disabled={submitting}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.985 }}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#09172A] px-5 py-3.5 text-sm font-medium text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Generando suscripción en Mercado Pago...
                        </>
                      ) : (
                        <>
                          <CreditCard className="h-4 w-4 text-[#D8B76A]" />
                          Continuar a Mercado Pago ({formatMxn(plan.amountMxn)}
                          /mes)
                        </>
                      )}
                    </motion.button>
                  </motion.form>
                )}

                {checkout && !confirmation && (
                  <motion.div
                    key="checkout-sandbox"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                    className="space-y-5"
                  >
                    <div className="rounded-2xl border border-[#C49B45]/30 bg-[#FBF6EA] p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E6C23]">
                        Modo Sandbox de Mercado Pago Activo
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#3E3219]">
                        No se detectó <code>MERCADOPAGO_ACCESS_TOKEN</code> en{" "}
                        <code>.env</code>. Se creó tu pre-aprobación local{" "}
                        <span className="font-mono-code font-semibold text-[#09172A]">
                          {checkout.mpPreapprovalId}
                        </span>{" "}
                        para probar el flujo completo de webhook y emisión
                        automática de folios.
                      </p>
                      {checkout.referralApplied && (
                        <p className="mt-2 text-xs font-semibold text-emerald-800">
                          Código de referido aplicado (
                          {checkout.referralApplied}): al aprobarse el pago
                          recibirás +1 folio extra.
                        </p>
                      )}
                    </div>

                    {error && (
                      <div className="rounded-xl border border-red-200/80 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-700">
                        {error}
                      </div>
                    )}

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={handleSimulateApprovedPayment}
                      disabled={simulating}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-3.5 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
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
                    </motion.button>
                  </motion.div>
                )}

                {confirmation && checkout && (
                  <motion.div
                    key="checkout-confirmed"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                    className="space-y-5"
                  >
                    <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                      <div>
                        <h4 className="font-serif-editorial text-lg font-medium text-emerald-950">
                          ¡Mazal Tov! Tu suscripción quedó activa
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                          El webhook idempotente de Mercado Pago aprobó tu
                          aportación, generó tus folios del mes y registró tu
                          confirmación por Kapso WhatsApp y Resend.
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#647080]">
                        <Ticket className="h-3.5 w-3.5 text-[#9A7426]" />
                        Tus folios emitidos ({confirmation.foliosIssued.length})
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {confirmation.foliosIssued.map((folio) => (
                          <span
                            key={folio}
                            className="font-mono-code rounded-full border border-[#D8B76A]/35 bg-[#09172A] px-3.5 py-1.5 text-sm font-medium text-[#E2C57C]"
                          >
                            {folio}
                          </span>
                        ))}
                      </div>
                      {confirmation.referralBonuses.length > 0 && (
                        <p className="mt-2.5 text-xs text-emerald-800">
                          Bono de referido acreditado también a{" "}
                          <strong>
                            {confirmation.referralBonuses[0].memberName}
                          </strong>{" "}
                          ({confirmation.referralBonuses[0].folio}).
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                      <Link
                        href="/mi-cuenta"
                        onClick={onClose}
                        className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#09172A] px-5 py-3 text-sm font-medium text-[#FAF8F3] transition hover:bg-[#132946]"
                      >
                        Ir a mi Portal de Socio
                        <ArrowRight className="h-4 w-4 text-[#D8B76A]" />
                      </Link>
                      <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full border border-[#09172A]/[0.12] px-5 py-3 text-sm font-medium text-[#4D596A] transition hover:bg-[#F8F6F1]"
                      >
                        Cerrar
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
