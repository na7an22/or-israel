import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isAdminAuthRequired,
  setAdminSessionCookie,
  verifyAdminPassword,
} from "@/lib/auth";

const loginSchema = z.object({
  password: z.string().min(1, "Ingresa la contraseña de administrador"),
});

export async function POST(request: Request) {
  try {
    if (!isAdminAuthRequired()) {
      return NextResponse.json({
        ok: true,
        authenticated: true,
        authRequired: false,
        mode: "demo_open",
      });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ingresa la contraseña de administrador." },
        { status: 400 }
      );
    }

    if (!verifyAdminPassword(parsed.data.password)) {
      return NextResponse.json(
        { error: "Contraseña de administrador incorrecta." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      authenticated: true,
      authRequired: true,
      mode: "protected",
    });
    setAdminSessionCookie(response);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Error procesando el inicio de sesión." },
      { status: 500 }
    );
  }
}
