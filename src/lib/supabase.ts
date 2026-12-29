import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { IntegrationStatus } from "@/lib/types";

let adminClient: SupabaseClient | null = null;
let publicClient: SupabaseClient | null = null;

function cleanEnv(value: string | undefined): string {
  return (value ?? "").trim();
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

export function isSupabasePublicConfigured(): boolean {
  return Boolean(
    cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!adminClient) {
    adminClient = createClient(
      cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL),
      cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY),
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return adminClient;
}

export function getSupabasePublic(): SupabaseClient | null {
  if (!isSupabasePublicConfigured()) return null;
  if (!publicClient) {
    publicClient = createClient(
      cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL),
      cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return publicClient;
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    supabase: isSupabaseConfigured(),
    mercadopago: Boolean(cleanEnv(process.env.MERCADOPAGO_ACCESS_TOKEN)),
    kapso: Boolean(
      cleanEnv(process.env.KAPSO_API_KEY) &&
        cleanEnv(process.env.KAPSO_PHONE_NUMBER_ID)
    ),
    grok: Boolean(cleanEnv(process.env.XAI_API_KEY)),
    resend: Boolean(cleanEnv(process.env.RESEND_API_KEY)),
    shabbatGuardEnabled:
      (process.env.ENABLE_SHABBAT_GUARD ?? "true") !== "false",
  };
}

export type IntegrationMode = "live" | "sandbox";

export function getIntegrationModes(): {
  supabase: IntegrationMode;
  mercadopago: IntegrationMode;
  kapso: IntegrationMode;
  grok: IntegrationMode;
  resend: IntegrationMode;
} {
  const status = getIntegrationStatus();
  return {
    supabase: status.supabase ? "live" : "sandbox",
    mercadopago: status.mercadopago ? "live" : "sandbox",
    kapso: status.kapso ? "live" : "sandbox",
    grok: status.grok ? "live" : "sandbox",
    resend: status.resend ? "live" : "sandbox",
  };
}

export async function checkSupabaseConnection(): Promise<{
  mode: IntegrationMode;
  connected: boolean | null;
  latencyMs: number | null;
  reason?: string;
}> {
  const client = getSupabaseAdmin();
  if (!client) {
    return {
      mode: "sandbox",
      connected: null,
      latencyMs: null,
    };
  }

  const startedAt = Date.now();
  try {
    const { error } = await client.from("plans").select("id").limit(1);
    const latencyMs = Date.now() - startedAt;

    if (error) {
      return {
        mode: "live",
        connected: false,
        latencyMs,
        reason: error.code ? `db_error_${error.code}` : "db_query_failed",
      };
    }

    return {
      mode: "live",
      connected: true,
      latencyMs,
    };
  } catch {
    return {
      mode: "live",
      connected: false,
      latencyMs: Date.now() - startedAt,
      reason: "connection_failed",
    };
  }
}
