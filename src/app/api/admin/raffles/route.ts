import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@/lib/store";
import type { Raffle } from "@/lib/types";

const raffleInputSchema = z.object({
  id: z.string().optional(),
  cycleYm: z.string().regex(/^\d{4}-\d{2}$/, "Formato requerido: AAAA-MM"),
  monthLabel: z.string().min(3),
  title: z.string().min(3),
  description: z.string().min(6),
  standardPrize: z.string().min(3),
  premiumPrize: z.string().min(3),
  estimatedValueMxn: z.number().int().min(1000),
  sponsorName: z.string().min(2),
  sponsorCategory: z.string().min(2).default("Patrocinador Comunitario"),
  closesAt: z.string().min(8),
  status: z.enum(["active", "scheduled", "closed"]).default("scheduled"),
  impactSummary: z
    .string()
    .default(
      "Fondos destinados a tefilot diarias, desayunos de Shajarit, clases de Torá, Irgún infantil y seudot de Shabat."
    ),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = raffleInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de rifa inválidos",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const store = getStore();
    const data = parsed.data;

    // Si se marca como active, pasar cualquier otra rifa activa a scheduled
    if (data.status === "active") {
      for (const r of store.raffles) {
        if (r.status === "active" && r.id !== data.id) {
          r.status = "scheduled";
        }
      }
    }

    if (data.id) {
      const existing = store.raffles.find((r) => r.id === data.id);
      if (!existing) {
        return NextResponse.json(
          { error: "Rifa no encontrada" },
          { status: 404 }
        );
      }
      Object.assign(existing, {
        cycleYm: data.cycleYm,
        monthLabel: data.monthLabel,
        title: data.title,
        description: data.description,
        standardPrize: data.standardPrize,
        premiumPrize: data.premiumPrize,
        estimatedValueMxn: data.estimatedValueMxn,
        sponsorName: data.sponsorName,
        sponsorCategory: data.sponsorCategory,
        closesAt: data.closesAt,
        status: data.status,
        impactSummary: data.impactSummary,
      });
      return NextResponse.json({ ok: true, raffle: existing });
    }

    const created: Raffle = {
      id: `raf-${data.cycleYm}-${crypto.randomBytes(2).toString("hex")}`,
      cycleYm: data.cycleYm,
      monthLabel: data.monthLabel,
      title: data.title,
      description: data.description,
      standardPrize: data.standardPrize,
      premiumPrize: data.premiumPrize,
      estimatedValueMxn: data.estimatedValueMxn,
      sponsorName: data.sponsorName,
      sponsorCategory: data.sponsorCategory,
      closesAt: data.closesAt,
      status: data.status,
      drawHash: null,
      drawSeed: null,
      winnerTicketId: null,
      winnerFolioCode: null,
      winnerMemberName: null,
      winnerPlanName: null,
      winnerGotPremiumUpgrade: false,
      drawnAt: null,
      impactSummary: data.impactSummary,
    };

    store.raffles.unshift(created);
    return NextResponse.json({ ok: true, raffle: created }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error guardando la rifa";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
