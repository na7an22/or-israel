# Or Israel México — Club de Socios y Rifas Mensuales

Plataforma web de suscripciones mensuales recurrentes y rifas auditables para **Or Israel México** (shul comunitario en Tecamachalco), construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** y **Supabase (PostgreSQL)**, lista para desplegar en **Vercel**.

---

## Qué incluye esta plataforma

- **Landing Pública (`/`)**:
  - Hero con cuenta regresiva en vivo a la **Rifa del Mes**, premio principal y **Upgrade Socio Kéter Premium** (modelo Ototo).
  - Sección de impacto comunitario de Or Israel México (tefilot diarias, desayunos de Shajarit, clases de Torá, Irgún infantil y seudot de Shabat).
  - 3 niveles de suscripción mensual (**Socio Or** $500 MXN/mes · 1 folio, **Socio Torá** $1,000 MXN/mes · 3 folios, **Socio Kéter Premium** $2,000 MXN/mes · 7 folios + Upgrade Premium) con flujo interactivo de checkout.
  - Beneficios y patrocinadores comunitarios en Tecamachalco, muro de ganadores, reglas transparentes del sorteo, preguntas frecuentes y **widget de chat con Asistente IA (xAI Grok)**.
- **Portal del Socio (`/mi-cuenta`)**:
  - Consulta segura por **correo electrónico, WhatsApp o código de socio** con sesión por cookie HTTP-only firmada (`oi_member_session`), sin exponer datos de otros socios en producción.
  - Estado de suscripción, credencial digital comunitaria, folios asignados del mes actual e historial, enlace/código de referidos (+1 folio extra), historial de aportaciones y preferencias de notificaciones por WhatsApp y correo persistidas en Supabase.
- **Panel de Administración Protegido (`/admin` y `/api/admin/*`)**:
  - Protección por contraseña (`ADMIN_PASSWORD`) + cookie HTTP-only firmada con HMAC-SHA256 (`ADMIN_SESSION_SECRET`), pantalla de inicio de sesión y botón de cerrar sesión. Cuando `ADMIN_PASSWORD` no está configurada, muestra un aviso claro de modo demo/preview.
  - Métricas de socios activos, MRR bruto/neto y pagos por recuperar; gestión y calendario de rifas mensuales; tabla de socios; **ejecutor/auditor transparente del sorteo con huella SHA-256**; y disparador de recordatorios por WhatsApp (Kapso) y correo (Resend) con **Guardia Halájica de Shabat**.
- **Persistencia real en Supabase/Postgres + Fallback automático a Sandbox**:
  - `src/lib/repository.ts` utiliza PostgreSQL real vía `@supabase/supabase-js` cuando `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` están configuradas, y cae automáticamente al store sandbox en memoria cuando faltan credenciales.
  - Migraciones SQL en `supabase/migrations/`:
    - `0001_initial_schema.sql`: tablas, índices, triggers `updated_at`, idempotencia de webhooks, políticas RLS base y seed de los 3 planes.
    - `0002_operational_persistence.sql`: índices de búsqueda case-insensitive, restricción de rifa activa única, secuencia y RPC atómica `allocate_ticket_folios` restringida a `service_role`, y seed idempotente de rifas iniciales y patrocinadores comunitarios.
- **Diagnóstico de salud (`GET /api/health`)**:
  - Devuelve el modo activo (`"live"` o `"sandbox"`) de cada integración (`supabase`, `mercadopago`, `kapso`, `grok`, `resend`), estado de seguridad y check de conexión a PostgreSQL sin exponer jamás ningún secreto.

---

## Arranque local rápido (Modo Sandbox automático)

Cuando no existen llaves de terceros en `.env.local`, todas las integraciones (**Supabase**, **Mercado Pago**, **Kapso WhatsApp**, **xAI Grok** y **Resend**) operan en **Modo Sandbox / Demo** con datos realistas para probar todo el flujo extremo a extremo sin romperse.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000):

- `/` — Landing pública + Checkout interactivo + Chat IA.
- `/mi-cuenta` — Portal del socio con consulta por correo/WhatsApp/código (y selector rápido demo en Modo Sandbox).
- `/admin` — Panel del comité, auditor de sorteo SHA-256 y bitácora de mensajes.
- `/api/health` — Estado de integraciones (`live` vs `sandbox`) y conectividad de base de datos.

### Comandos de verificación

```bash
npm run typecheck
npm run lint
npm run build
```

---

## Guía de despliegue: Supabase + Vercel

### Paso 1: Crear y migrar la base de datos en Supabase

1. Crea un proyecto en [Supabase](https://supabase.com/dashboard).
2. Aplica las migraciones en orden (`0001` y luego `0002`), ya sea con **Supabase CLI**:
   ```bash
   supabase link --project-ref <tu-project-ref>
   supabase db push
   ```
   o copiando y ejecutando ambos archivos desde el **SQL Editor** de Supabase:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_operational_persistence.sql`
3. Copia en **Project Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (mantener estrictamente privada en servidor)

### Paso 2: Configurar variables de entorno y desplegar en Vercel

1. Importa el repositorio `na7an22/or-israel` en [Vercel](https://vercel.com/new).
2. En **Project Settings → Environment Variables**, agrega al menos:
   - `NEXT_PUBLIC_APP_URL` (ej. `https://socios.orisrael.mx`)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD` (contraseña fuerte del comité) y `ADMIN_SESSION_SECRET` (secreto aleatorio de 32+ bytes, ej. `openssl rand -hex 32`)
   - Las llaves de **Mercado Pago**, **Kapso**, **xAI Grok** y **Resend** conforme las vayas activando.
3. Despliega y verifica `GET https://tu-dominio/api/health`: confirma que `"supabase": "live"`, `"connected": true` y `"adminAuth": "protected"`.

### Paso 3: Registrar webhooks en producción

Una vez desplegado en Vercel (por ejemplo en `https://socios.orisrael.mx`):

1. **Mercado Pago México**: registrar `POST https://socios.orisrael.mx/api/webhooks/mercadopago` para eventos `subscription_preapproval` y `subscription_authorized_payment` / `payment`, y configurar `MERCADOPAGO_WEBHOOK_SECRET`.
2. **Kapso WhatsApp**: registrar `POST https://socios.orisrael.mx/api/webhooks/kapso` para `whatsapp.message.received` en tu `phone_number_id`, y configurar `KAPSO_WEBHOOK_SECRET`.

---

## Referencia de variables de entorno (`.env.example`)

| Variable | Servicio | Requerida en prod | Descripción |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | App | Sí | URL pública desplegada (ej. `https://socios.orisrael.mx`). Usada en `back_url` de Mercado Pago, enlaces de referidos y correos. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase | Sí | URL de tu proyecto Supabase (`https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase | Sí | Llave pública anon/publishable para lecturas públicas con RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | Sí | Llave de servicio (solo servidor) para persistencia, webhooks firmados y operaciones de `/admin`. |
| `ADMIN_PASSWORD` | Seguridad `/admin` | Sí | Contraseña de acceso al panel del comité. Si se omite, `/admin` queda abierto en modo demo con aviso. |
| `ADMIN_SESSION_SECRET` | Seguridad `/admin` | Recomendada | Secreto HMAC-SHA256 para firmar cookies HTTP-only de sesión (`oi_admin_session` y `oi_member_session`). Si se omite, se deriva de `ADMIN_PASSWORD`. |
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
