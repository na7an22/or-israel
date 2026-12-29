import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { IntegrationStatus } from "@/lib/types";

let adminClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!adminClient) {
    adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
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

export function getIntegrationStatus(): IntegrationStatus {
  return {
    supabase: isSupabaseConfigured(),
    mercadopago: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
    kapso: Boolean(
      process.env.KAPSO_API_KEY && process.env.KAPSO_PHONE_NUMBER_ID
    ),
    grok: Boolean(process.env.XAI_API_KEY),
    resend: Boolean(process.env.RESEND_API_KEY),
    shabbatGuardEnabled:
      (process.env.ENABLE_SHABBAT_GUARD ?? "true") !== "false",
  };
}
