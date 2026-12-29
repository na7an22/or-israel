-- ============================================================================
-- Or Israel México — Plataforma de Socios y Rifas Mensuales
-- Migración 0002: Ajustes operativos, generación atómica de folios, índices y
-- seed idempotente de rifas iniciales y patrocinadores de Tecamachalco
-- ============================================================================

-- Endurecer search_path en la función trigger de updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Columnas complementarias para trazabilidad UI y muro de ganadores
-- ----------------------------------------------------------------------------
alter table public.plans
  add column if not exists badge text;

update public.plans set badge = 'Más popular'
  where slug = 'tora' and badge is null;

update public.plans set badge = 'Upgrade Premium'
  where slug = 'keter' and badge is null;

alter table public.raffles
  add column if not exists month_label text,
  add column if not exists sponsor_category text,
  add column if not exists winner_testimonial text;

-- ----------------------------------------------------------------------------
-- Índices para búsquedas case-insensitive, consultas de portal e idempotencia
-- ----------------------------------------------------------------------------
create index if not exists idx_members_email_lower
  on public.members (lower(email));

create index if not exists idx_members_referral_code_upper
  on public.members (upper(referral_code));

create index if not exists idx_subscriptions_member_created
  on public.subscriptions (member_id, created_at desc);

create index if not exists idx_referrals_referred_status
  on public.referrals (referred_member_id, status);

create unique index if not exists idx_raffles_single_active
  on public.raffles (status)
  where status = 'active';

-- ----------------------------------------------------------------------------
-- Secuencia y función RPC atómica para emisión sin colisiones de folios #OI-XXXX
-- Restringida exclusivamente a service_role (backend / webhooks firmados)
-- ----------------------------------------------------------------------------
create sequence if not exists public.ticket_folio_seq
  start with 101
  increment by 1
  minvalue 1
  cache 1;

create or replace function public.allocate_ticket_folios(p_count integer default 1)
returns text[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_result text[] := '{}';
  v_i integer;
  v_next bigint;
begin
  if p_count is null or p_count < 1 or p_count > 100 then
    raise exception 'p_count debe estar entre 1 y 100';
  end if;

  for v_i in 1..p_count loop
    v_next := nextval('public.ticket_folio_seq');
    v_result := array_append(v_result, '#OI-' || lpad(v_next::text, 4, '0'));
  end loop;

  return v_result;
end;
$$;

revoke all on function public.allocate_ticket_folios(integer) from public, anon, authenticated;
grant execute on function public.allocate_ticket_folios(integer) to service_role;
grant usage, select on sequence public.ticket_folio_seq to service_role;

-- ----------------------------------------------------------------------------
-- Seed idempotente de patrocinadores y beneficios comunitarios (Tecamachalco)
-- ----------------------------------------------------------------------------
insert into public.sponsors_perks (
  business_name,
  category,
  perk_title,
  perk_description,
  discount_code,
  location,
  valid_until,
  is_featured,
  is_active
)
select
  s.business_name,
  s.category,
  s.perk_title,
  s.perk_description,
  s.discount_code,
  s.location,
  s.valid_until::date,
  s.is_featured,
  true
from (
  values
    (
      'Bistró Kosher Tecamachalco',
      'Restaurante Kosher',
      '20% de descuento en cenas de domingo a jueves',
      'Válido presentando tu credencial digital de socio activo en /mi-cuenta. Aplica en platillos y bebidas sin alcohol.',
      'ORISRAEL20',
      'Fuente de Tritones, Tecamachalco',
      '2027-06-30',
      true
    ),
    (
      'Panadería & Jala L''Jaim',
      'Panadería Kosher',
      'Jalá tradicional de cortesía los viernes en compras mayores a $350',
      'Recoge tu pedido de Shabat con beneficio exclusivo para socios de Or Israel México.',
      'SHABAT-OI',
      'Av. de los Bosques, Tecamachalco',
      '2027-06-30',
      true
    ),
    (
      'Judaica Bet Or',
      'Judaica & Regalos',
      '15% en mezuzot, talitot y regalos de Bar/Bat Mitzvá',
      'Incluye revisión inicial con sofer certificado para socios activos del Club Or Israel.',
      'BETOR15',
      'Interlomas / Tecamachalco',
      '2027-12-31',
      false
    ),
    (
      'Viajes Keren',
      'Agencia de Viajes',
      'Upgrade de traslados o $1,500 MXN en paquetes familiares',
      'Beneficio válido en vuelos y hoteles nacionales e internacionales reservando con tu código de socio.',
      'KEREN-SOCIO',
      'Bosques de las Lomas',
      '2027-09-30',
      false
    )
) as s(business_name, category, perk_title, perk_description, discount_code, location, valid_until, is_featured)
where not exists (
  select 1 from public.sponsors_perks existing
  where existing.discount_code = s.discount_code
);

-- ----------------------------------------------------------------------------
-- Seed idempotente de rifa inicial activa y próximas rifas programadas
-- ----------------------------------------------------------------------------
insert into public.raffles (
  cycle_ym,
  month_label,
  title,
  description,
  standard_prize,
  premium_prize,
  estimated_value_mxn,
  sponsor_name,
  sponsor_category,
  closes_at,
  status,
  impact_summary
)
select
  '2027-01',
  'Enero 2027',
  'Rifa de Lanzamiento · Tecnología Apple',
  'Participa automáticamente con tu membresía mensual mientras sostienes las tefilot diarias, desayunos de Shajarit y clases de Torá en Or Israel Tecamachalco.',
  'iPhone 16 Pro 256 GB o $28,000 MXN en efectivo',
  'iPhone 16 Pro 256 GB + Apple Watch Ultra 2',
  28000,
  'TechStore Comunidad & Familia Alazraki',
  'Tecnología',
  '2027-01-28T20:00:00-06:00'::timestamptz,
  'active',
  'Este mes la recaudación cubre 30 días de desayunos tras Shajarit, mantenimiento del Bet Hamidrash y actividades del Irgún infantil.'
where not exists (select 1 from public.raffles where status = 'active')
  and not exists (select 1 from public.raffles where cycle_ym = '2027-01');

insert into public.raffles (
  cycle_ym,
  month_label,
  title,
  description,
  standard_prize,
  premium_prize,
  estimated_value_mxn,
  sponsor_name,
  sponsor_category,
  closes_at,
  status,
  impact_summary
)
values
  (
    '2027-02',
    'Febrero 2027',
    'Escapada VTP de Descanso',
    'Un fin de semana para recargar energías en pareja con vuelos y hotel boutique incluidos.',
    'Viaje para 2 a Tulum o Cozumel (3 noches, topado $30,000 MXN)',
    'Upgrade Suite Frente al Mar + vuelos flexibles ($45,000 MXN)',
    30000,
    'Viajes Keren Tecamachalco',
    'Viajes',
    '2027-02-28T20:00:00-06:00'::timestamptz,
    'scheduled',
    'Fondos destinados a las seudot de Shabat, Purim comunitario y clases nocturnas de Torá.'
  ),
  (
    '2027-03',
    'Marzo 2027',
    'Judaica de Lujo Artesanal',
    'Artículos de Judaica certificados por sofer autorizado para el hogar y la tefilá diaria.',
    'Tefilín AAA + Talit de lujo y funda bordada a mano',
    'Set Tefilín AAA + Copa de Kidush de plata 925',
    26000,
    'Judaica Bet Or',
    'Judaica',
    '2027-03-28T20:00:00-06:00'::timestamptz,
    'scheduled',
    'Apoyo especial para la preparación comunitaria de Pésaj y becas de estudio.'
  )
on conflict (cycle_ym) do nothing;
