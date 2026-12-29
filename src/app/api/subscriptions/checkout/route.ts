import { NextResponse } from "next/server";
import { z } from "zod";
import { setMemberSessionCookie } from "@/lib/auth";
import { normalizeMexicanPhone } from "@/lib/format";
import { createMercadoPagoSubscription } from "@/lib/mercadopago";
import {
  createOrUpdateMemberWithSubscription,
  getPlanBySlug,
} from "@/lib/repository";

const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Ingresa tu nombre completo"),
  email: z.string().trim().email("Ingresa un correo electrónico válido"),
  phone: z.string().trim().min(8, "Ingresa un número de WhatsApp válido"),
  planSlug: z.enum(["or", "tora", "keter"]),
  referralCode: z.string().trim().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos inválidos",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { fullName, email, phone, planSlug, referralCode } = parsed.data;
    const plan = await getPlanBySlug(planSlug);
    const phoneE164 = normalizeMexicanPhone(phone);
    const externalReference = `oisrael_${plan.slug}_${Date.now()}`;

    const mpCheckout = await createMercadoPagoSubscription({
      plan,
      payerEmail: email,
      memberName: fullName,
      externalReference,
    });

    const { member, subscription, referrer } =
      await createOrUpdateMemberWithSubscription({
        fullName,
        email,
        phoneE164,
        planSlug,
        referralCode,
        mpPreapprovalId: mpCheckout.preapprovalId,
        mpInitPoint: mpCheckout.initPoint,
        status: "pending",
      });

    const response = NextResponse.json(
      {
        ok: true,
        mode: mpCheckout.mode,
        memberId: member.id,
        subscriptionId: subscription.id,
        mpPreapprovalId: mpCheckout.preapprovalId,
        initPoint: mpCheckout.initPoint,
        plan: {
          slug: plan.slug,
          name: plan.name,
          amountMxn: plan.amountMxn,
          ticketsPerMonth: plan.ticketsPerMonth,
          isPremium: plan.isPremium,
        },
        referralApplied: referrer ? referrer.fullName : null,
      },
      { status: 201 }
    );

    setMemberSessionCookie(response, member.id);
    return response;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error inesperado al iniciar el checkout";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
