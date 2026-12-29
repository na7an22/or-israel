-- ============================================================================
-- Or Israel México — Plataforma de Socios y Rifas Mensuales
-- Migración inicial 0001: Esquema completo, índices, triggers y políticas RLS
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Función auxiliar para actualizar updated_at automáticamente
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. members (Socios de Or Israel México)
-- ----------------------------------------------------------------------------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  full_name text not null,
  email text not null,
  phone_e164 text not null,
  kapso_bsuid text unique,
  referral_code text not null unique,
  referred_by uuid references public.members(id) on delete set null,
  notify_whatsapp boolean not null default true,
  notify_email boolean not null default true,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint members_email_unique unique (email)
);

create index if not exists idx_members_phone_e164 on public.members (phone_e164);
create index if not exists idx_members_referred_by on public.members (referred_by) where referred_by is not null;
create index if not exists idx_members_auth_user_id on public.members (auth_user_id) where auth_user_id is not null;

create trigger trg_members_updated_at
  before update on public.members
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. plans (Niveles de suscripción mensual sincronizados con Mercado Pago)
-- ----------------------------------------------------------------------------
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('or', 'tora', 'keter')),
  name text not null,
  subtitle text not null,
  mp_plan_id text unique,
  amount_mxn integer not null check (amount_mxn > 0),
  tickets_per_month integer not null check (tickets_per_month > 0),
  is_premium boolean not null default false,
  prize_level text not null,
  perks jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_plans_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. subscriptions (Suscripciones recurrentes en Mercado Pago México)
-- ----------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete restrict,
  mp_preapproval_id text unique,
  mp_init_point text,
  status text not null default 'pending'
    check (status in ('pending', 'authorized', 'paused', 'cancelled', 'past_due')),
  billing_day smallint not null default 1 check (billing_day between 1 and 28),
  next_payment_date date,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_member_id on public.subscriptions (member_id);
create index if not exists idx_subscriptions_plan_id on public.subscriptions (plan_id);
create index if not exists idx_subscriptions_status on public.subscriptions (status);

create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. sponsors_perks (Patrocinadores y beneficios comunitarios en Tecamachalco)
-- ----------------------------------------------------------------------------
create table if not exists public.sponsors_perks (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  category text not null,
  perk_title text not null,
  perk_description text not null,
  discount_code text not null,
  location text not null default 'Tecamachalco',
  valid_until date,
  logo_url text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sponsors_perks_active on public.sponsors_perks (is_active, is_featured);

create trigger trg_sponsors_perks_updated_at
  before update on public.sponsors_perks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. raffles (Rifas mensuales y trazabilidad auditable del sorteo)
-- ----------------------------------------------------------------------------
create table if not exists public.raffles (
  id uuid primary key default gen_random_uuid(),
  cycle_ym text not null unique check (cycle_ym ~ '^\d{4}-\d{2}$'),
  title text not null,
  description text not null,
  standard_prize text not null,
  premium_prize text not null,
  estimated_value_mxn integer not null check (estimated_value_mxn >= 0),
  sponsor_id uuid references public.sponsors_perks(id) on delete set null,
  sponsor_name text,
  closes_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('active', 'scheduled', 'closed', 'drawn')),
  draw_hash text,
  draw_seed text,
  winner_ticket_id uuid,
  drawn_at timestamptz,
  impact_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_raffles_status_closes_at on public.raffles (status, closes_at);
create index if not exists idx_raffles_sponsor_id on public.raffles (sponsor_id) where sponsor_id is not null;

create trigger trg_raffles_updated_at
  before update on public.raffles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. payments (Cobros mensuales de Mercado Pago; solo approved genera folios)
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  mp_payment_id text not null unique,
  cycle_ym text not null check (cycle_ym ~ '^\d{4}-\d{2}$'),
  amount_mxn numeric(10, 2) not null check (amount_mxn >= 0),
  mp_fee_mxn numeric(10, 2) not null default 0 check (mp_fee_mxn >= 0),
  status text not null check (status in ('approved', 'pending', 'rejected', 'refunded')),
  failure_reason text,
  retry_count smallint not null default 0 check (retry_count >= 0),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_subscription_cycle on public.payments (subscription_id, cycle_ym);
create index if not exists idx_payments_member_cycle on public.payments (member_id, cycle_ym);
create index if not exists idx_payments_status on public.payments (status, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. tickets (Folios / boletos automáticos emitidos por ciclo)
-- ----------------------------------------------------------------------------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  raffle_id uuid not null references public.raffles(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  folio_code text not null,
  source text not null check (source in ('subscription', 'referral_bonus', 'extra_purchase')),
  is_premium_eligible boolean not null default false,
  created_at timestamptz not null default now(),
  constraint tickets_raffle_folio_unique unique (raffle_id, folio_code)
);

create index if not exists idx_tickets_raffle_member on public.tickets (raffle_id, member_id);
create index if not exists idx_tickets_member_id on public.tickets (member_id, created_at desc);
create index if not exists idx_tickets_payment_id on public.tickets (payment_id) where payment_id is not null;

-- Vincular winner_ticket_id en raffles ahora que existe tickets
alter table public.raffles
  drop constraint if exists fk_raffles_winner_ticket;
alter table public.raffles
  add constraint fk_raffles_winner_ticket
  foreign key (winner_ticket_id) references public.tickets(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 8. referrals (Programa de embajadores / referidos: +1 folio extra)
-- ----------------------------------------------------------------------------
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_member_id uuid not null references public.members(id) on delete cascade,
  referred_member_id uuid not null unique references public.members(id) on delete cascade,
  cycle_ym text not null check (cycle_ym ~ '^\d{4}-\d{2}$'),
  status text not null default 'pending' check (status in ('pending', 'qualified', 'rewarded')),
  bonus_ticket_id uuid references public.tickets(id) on delete set null,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  constraint referrals_no_self_ref check (referrer_member_id <> referred_member_id)
);

create index if not exists idx_referrals_referrer on public.referrals (referrer_member_id, status);

-- ----------------------------------------------------------------------------
-- 9. message_logs (Trazabilidad de notificaciones Kapso WhatsApp y Resend Email)
-- ----------------------------------------------------------------------------
create table if not exists public.message_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete set null,
  channel text not null check (channel in ('whatsapp', 'email')),
  template text not null,
  recipient text not null,
  subject_or_title text not null,
  preview text not null,
  status text not null check (status in ('sent', 'queued_shabbat', 'sandbox_logged', 'failed')),
  provider_message_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_message_logs_member_created on public.message_logs (member_id, created_at desc);
create index if not exists idx_message_logs_channel_status on public.message_logs (channel, status, created_at desc);

-- ----------------------------------------------------------------------------
-- 10. webhook_events (Idempotencia estricta para Mercado Pago, Kapso y Resend)
-- ----------------------------------------------------------------------------
create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('mercadopago', 'kapso', 'resend')),
  external_event_id text not null,
  event_type text not null,
  payload_hash text not null,
  status text not null default 'processed' check (status in ('processed', 'ignored', 'failed')),
  error_message text,
  processed_at timestamptz not null default now(),
  constraint webhook_events_provider_external_unique unique (provider, external_event_id)
);

create index if not exists idx_webhook_events_processed_at on public.webhook_events (processed_at desc);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS) y políticas base
-- ----------------------------------------------------------------------------
alter table public.members enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.sponsors_perks enable row level security;
alter table public.raffles enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.referrals enable row level security;
alter table public.message_logs enable row level security;
alter table public.webhook_events enable row level security;

-- Lectura pública controlada de catálogo visible en la landing
create policy "plans_public_read"
  on public.plans for select
  using (is_active = true);

create policy "raffles_public_read"
  on public.raffles for select
  using (status in ('active', 'scheduled', 'drawn'));

create policy "sponsors_perks_public_read"
  on public.sponsors_perks for select
  using (is_active = true);

-- Socios autenticados pueden ver y editar su propio perfil y consultar sus datos
create policy "members_read_own"
  on public.members for select
  to authenticated
  using (auth_user_id = (select auth.uid()));

create policy "members_update_own_preferences"
  on public.members for update
  to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

create policy "subscriptions_read_own"
  on public.subscriptions for select
  to authenticated
  using (
    exists (
      select 1 from public.members m
      where m.id = subscriptions.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );

create policy "payments_read_own"
  on public.payments for select
  to authenticated
  using (
    exists (
      select 1 from public.members m
      where m.id = payments.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );

create policy "tickets_read_own"
  on public.tickets for select
  to authenticated
  using (
    exists (
      select 1 from public.members m
      where m.id = tickets.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );

create policy "referrals_read_own"
  on public.referrals for select
  to authenticated
  using (
    exists (
      select 1 from public.members m
      where m.id = referrals.referrer_member_id
        and m.auth_user_id = (select auth.uid())
    )
  );

create policy "message_logs_read_own"
  on public.message_logs for select
  to authenticated
  using (
    exists (
      select 1 from public.members m
      where m.id = message_logs.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );

-- Nota: El backend usa SUPABASE_SERVICE_ROLE_KEY (bypass RLS) para webhooks
-- firmados de Mercado Pago / Kapso, sorteos auditables y operaciones de /admin.

-- ----------------------------------------------------------------------------
-- Seed inicial: 3 planes de suscripción mensual de Or Israel México
-- ----------------------------------------------------------------------------
insert into public.plans (slug, name, subtitle, amount_mxn, tickets_per_month, is_premium, prize_level, perks, sort_order)
values
  (
    'or',
    'Socio Or',
    'Aportación base mensual',
    500,
    1,
    false,
    'Premio mensual estándar',
    '[
      "1 folio automático cada mes en la Rifa del Mes",
      "Confirmación de folios por WhatsApp y correo",
      "Acceso a beneficios y descuentos comunitarios en Tecamachalco"
    ]'::jsonb,
    1
  ),
  (
    'tora',
    'Socio Torá',
    'Más popular en la comunidad',
    1000,
    3,
    false,
    'Premio mensual estándar + bonos',
    '[
      "3 folios automáticos cada mes (mejor valor por folio)",
      "Acceso prioritario a rifas especiales de Jaguim",
      "1 folio extra por cada amigo referido que se suscriba",
      "Resumen mensual de impacto en Or Israel México"
    ]'::jsonb,
    2
  ),
  (
    'keter',
    'Socio Kéter Premium',
    'Nivel Premium con Upgrade',
    2000,
    7,
    true,
    'Upgrade de premio Premium (modelo Ototo)',
    '[
      "7 folios automáticos cada mes",
      "Upgrade de premio en meses seleccionados (ej. + Apple Watch Ultra o suite superior)",
      "Mención opcional en el tablero de socios de Or Israel",
      "Invitación a cenas y eventos especiales de socios"
    ]'::jsonb,
    3
  )
on conflict (slug) do nothing;
