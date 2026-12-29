# Or Israel México — Club de Socios y Rifas Mensuales (MVP Fase 1)

Plataforma web de suscripciones mensuales recurrentes y rifas auditables para **Or Israel México** (shul comunitario en Tecamachalco), construida con **Next.js (App Router)**, **TypeScript** y **Tailwind CSS**, lista para desplegar en **Vercel** y conectar con **Supabase (PostgreSQL)**.

---

## Qué incluye este MVP

- **Landing Pública (`/`)**:
  - Hero con cuenta regresiva en vivo a la **Rifa del Mes**, premio principal y **Upgrade Socio Kéter Premium** (modelo Ototo).
  - Sección de impacto comunitario de Or Israel México (tefilot diarias, desayunos de Shajarit, clases de Torá, Irgún infantil y seudot de Shabat).
  - 3 niveles de suscripción mensual (**Socio Or** $500 MXN/mes · 1 folio, **Socio Torá** $1,000 MXN/mes · 3 folios, **Socio Kéter Premium** $2,000 MXN/mes · 7 folios + Upgrade Premium) con flujo interactivo de checkout.
  - Beneficios y patrocinadores comunitarios en Tecamachalco, muro de ganadores, reglas transparentes del sorteo, preguntas frecuentes y **widget de chat con Asistente IA (xAI Grok)**.
- **Portal del Socio (`/mi-cuenta`)**:
  - Estado de suscripción, credencial digital comunitaria, folios asignados del mes actual e historial, enlace/código de referidos (+1 folio extra), historial de aportaciones y preferencias de notificaciones por WhatsApp y correo.
- **Panel de Administración (`/admin`)**:
  - Métricas de socios activos, MRR bruto/neto y pagos por recuperar; gestión y calendario de rifas mensuales; tabla de socios con simulador de webhooks de Mercado Pago; **ejecutor/auditor transparente del sorteo con huella SHA-256**; y disparador de recordatorios por WhatsApp (Kapso) y correo (Resend) con **Guardia Halájica de Shabat**.
- **Esquema PostgreSQL / Supabase**:
  - Migración inicial lista en `supabase/migrations/0001_initial_schema.sql` con tablas, índices, triggers `updated_at`, idempotencia de webhooks, políticas RLS base y seed de los 3 planes.

---

## Arranque local rápido (Modo Sandbox automático)

Cuando no existen llaves de terceros en `.env.local`, todas las integraciones (**Mercado Pago**, **Kapso WhatsApp**, **xAI Grok**, **Resend** y **Supabase**) operan en **Modo Sandbox / Demo** con datos realistas para probar todo el flujo extremo a extremo sin romperse.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000):

- `/` — Landing pública + Checkout interactivo (con botón de simulación de webhook en Sandbox) + Chat IA.
- `/mi-cuenta` — Portal del socio con selector de perfiles demo (activo, Premium y pago rechazado).
- `/admin` — Panel del comité, auditor de sorteo SHA-256 y bitácora de mensajes.

### Comandos de verificación

```bash
npm run typecheck
npm run lint
npm run build
```

---

## Base de datos en Supabase

Aplica la migración inicial `supabase/migrations/0001_initial_schema.sql` en tu proyecto de Supabase (mediante Supabase CLI `supabase db push` o desde el SQL Editor del dashboard). Incluye las tablas:

`members`, `plans`, `subscriptions`, `sponsors_perks`, `raffles`, `payments`, `tickets`, `referrals`, `message_logs` y `webhook_events`.

---

## Variables de entorno (`.env.example`)

Configura estas variables en `.env.local` (desarrollo) o en **Vercel → Project Settings → Environment Variables** para activar cada integración real:

| Variable | Servicio | Requerida en prod | Descripción |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | App | Sí | URL pública desplegada (ej. `https://socios.orisrael.mx`). Usada en `back_url` de Mercado Pago, enlaces de referidos y correos. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase | Sí | URL de tu proyecto Supabase (`https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase | Sí | Llave pública anon/publishable para sesiones de socios con RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | Sí | Llave de servicio (solo servidor) para webhooks firmados y operaciones de `/admin`. |
| `MERCADOPAGO_ACCESS_TOKEN` | Mercado Pago MX | Sí | Access Token de cuenta vendedora en México (con KYC aprobado) para `/preapproval_plan` y `/preapproval`. |
| `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago MX | Sí | Secreto para validar firma HMAC-SHA256 en el header `x-signature`. |
| `MERCADOPAGO_PLAN_OR_ID` | Mercado Pago MX | Opcional | ID de `/preapproval_plan` para Socio Or ($500 MXN). |
| `MERCADOPAGO_PLAN_TORA_ID` | Mercado Pago MX | Opcional | ID de `/preapproval_plan` para Socio Torá ($1,000 MXN). |
| `MERCADOPAGO_PLAN_KETER_ID` | Mercado Pago MX | Opcional | ID de `/preapproval_plan` para Socio Kéter Premium ($2,000 MXN). |
| `KAPSO_API_KEY` | Kapso WhatsApp | Sí | API Key (`X-API-Key`) de Kapso Platform. |
| `KAPSO_PHONE_NUMBER_ID` | Kapso WhatsApp | Sí | `phone_number_id` del número de WhatsApp Business conectado en Kapso. |
| `KAPSO_WEBHOOK_SECRET` | Kapso WhatsApp | Sí | Secreto HMAC-SHA256 para verificar el header `X-Webhook-Signature`. |
| `KAPSO_API_BASE_URL` | Kapso WhatsApp | Opcional | Base URL de Kapso (por defecto `https://api.kapso.ai`). |
| `KAPSO_DUNNING_WORKFLOW_ID` | Kapso WhatsApp | Opcional | ID del Workflow de recuperación de pago fallido en Kapso. |
| `XAI_API_KEY` | xAI Grok | Sí | API Key de xAI (`api.x.ai`) para el asistente web y de WhatsApp con tool calling. |
| `XAI_BASE_URL` | xAI Grok | Opcional | Endpoint compatible con OpenAI SDK (por defecto `https://api.x.ai/v1`). |
| `XAI_MODEL` | xAI Grok | Opcional | Modelo Grok a usar (por defecto `grok-4.3`). |
| `RESEND_API_KEY` | Resend | Sí | API Key de Resend para correos transaccionales HTML. |
| `RESEND_FROM_EMAIL` | Resend | Sí | Remitente verificado con SPF/DKIM/DMARC (ej. `"Or Israel México <socios@orisrael.mx>"`). |
| `COMMITTEE_ALERT_EMAIL` | Resend | Opcional | Correo del comité donde llegan alertas de patrocinadores y handoffs del asistente. |
| `ENABLE_SHABBAT_GUARD` | Halajá | Opcional | `true` por defecto. Pausa envíos proactivos durante Shabat en `America/Mexico_City`. |

---

## Webhooks para configurar en producción

Una vez desplegado en Vercel (por ejemplo en `https://socios.orisrael.mx`):

1. **Mercado Pago México**: registrar `POST https://socios.orisrael.mx/api/webhooks/mercadopago` para eventos `subscription_preapproval` y `subscription_authorized_payment` / `payment`.
2. **Kapso WhatsApp**: registrar `POST https://socios.orisrael.mx/api/webhooks/kapso` para `whatsapp.message.received` en tu `phone_number_id`.
