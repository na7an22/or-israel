import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "oi_admin_session";
export const MEMBER_COOKIE_NAME = "oi_member_session";

const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas
const MEMBER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 días

function sha256Buffer(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function getAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD ?? "").trim();
}

export function isAdminAuthRequired(): boolean {
  return getAdminPassword().length > 0;
}

function getSigningKey(namespace: "admin" | "member"): Buffer {
  const explicitSecret = (process.env.ADMIN_SESSION_SECRET ?? "").trim();
  const baseSecret =
    explicitSecret ||
    getAdminPassword() ||
    (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim() ||
    "or-israel-local-sandbox-session-key";

  return crypto
    .createHash("sha256")
    .update(`or-israel:${namespace}:v1:${baseSecret}`, "utf8")
    .digest();
}

function signPayload(
  namespace: "admin" | "member",
  payload: Record<string, unknown>
): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningKey(namespace))
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T extends { exp?: number }>(
  namespace: "admin" | "member",
  token: string | undefined | null
): T | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey(namespace))
    .update(encoded)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// ============================================================================
// Admin Session Helpers
// ============================================================================

export function verifyAdminPassword(candidate: string): boolean {
  const configured = getAdminPassword();
  if (!configured) return true;
  if (!candidate) return false;
  return crypto.timingSafeEqual(sha256Buffer(candidate), sha256Buffer(configured));
}

export function createAdminSessionToken(): string {
  const now = Date.now();
  return signPayload("admin", {
    role: "admin",
    iat: now,
    exp: now + ADMIN_SESSION_TTL_SECONDS * 1000,
    nonce: crypto.randomBytes(8).toString("hex"),
  });
}

export function verifyAdminSessionToken(
  token: string | undefined | null
): boolean {
  if (!isAdminAuthRequired()) return true;
  const payload = verifySignedPayload<{ role?: string; exp?: number }>(
    "admin",
    token
  );
  return payload?.role === "admin";
}

export async function getAdminSessionStatus(): Promise<{
  authRequired: boolean;
  authenticated: boolean;
  mode: "protected" | "demo_open";
}> {
  const authRequired = isAdminAuthRequired();
  if (!authRequired) {
    return {
      authRequired: false,
      authenticated: true,
      mode: "demo_open",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return {
    authRequired: true,
    authenticated: verifyAdminSessionToken(token),
    mode: "protected",
  };
}

export async function requireAdminAuth(): Promise<NextResponse | null> {
  const status = await getAdminSessionStatus();
  if (status.authRequired && !status.authenticated) {
    return NextResponse.json(
      {
        error: "No autorizado. Inicia sesión como administrador en /admin.",
        code: "ADMIN_AUTH_REQUIRED",
      },
      { status: 401 }
    );
  }
  return null;
}

export function setAdminSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: createAdminSessionToken(),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

// ============================================================================
// Member Portal Session Helpers
// ============================================================================

export function createMemberSessionToken(memberId: string): string {
  const now = Date.now();
  return signPayload("member", {
    role: "member",
    memberId,
    iat: now,
    exp: now + MEMBER_SESSION_TTL_SECONDS * 1000,
  });
}

export function verifyMemberSessionToken(
  token: string | undefined | null
): { memberId: string } | null {
  const payload = verifySignedPayload<{
    role?: string;
    memberId?: string;
    exp?: number;
  }>("member", token);
  if (payload?.role !== "member" || !payload.memberId) return null;
  return { memberId: payload.memberId };
}

export async function getMemberSessionFromCookies(): Promise<{
  memberId: string;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(MEMBER_COOKIE_NAME)?.value;
  return verifyMemberSessionToken(token);
}

export function setMemberSessionCookie(
  response: NextResponse,
  memberId: string
): void {
  response.cookies.set({
    name: MEMBER_COOKIE_NAME,
    value: createMemberSessionToken(memberId),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MEMBER_SESSION_TTL_SECONDS,
  });
}

export function clearMemberSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: MEMBER_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
