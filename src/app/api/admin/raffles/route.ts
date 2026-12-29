import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminAuth } from "@/lib/auth";
import { upsertRaffle } from "@/lib/repository";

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
  const authError = await requireAdminAuth();
  if (authError) return authError;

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

    const { raffle, created } = await upsertRaffle(parsed.data);
    return NextResponse.json(
      { ok: true, raffle },
      { status: created ? 201 : 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error guardando la rifa";
    const status = message === "Rifa no encontrada" ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
