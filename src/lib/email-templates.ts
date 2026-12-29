import { formatDateEs, formatMxn, getAppBaseUrl } from "@/lib/format";

function wrapEmailLayout(title: string, badge: string, bodyHtml: string): string {
  const baseUrl = getAppBaseUrl();
  return `<!DOCTYPE html>
<html lang="es-MX">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B1F3A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:linear-gradient(135deg,#0B1F3A 0%,#14335C 100%);padding:28px 32px;color:#FFFFFF;">
              <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#E7C26B;font-weight:700;margin-bottom:8px;">
                OR ISRAEL MÉXICO · TECAMACHALCO
              </div>
              <div style="display:inline-block;background:rgba(212,160,57,0.18);color:#F7DCA0;border:1px solid rgba(212,160,57,0.45);padding:4px 10px;border-radius:999px;font-size:11px;font-weight:600;margin-bottom:10px;">
                ${badge}
              </div>
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#FFFFFF;">
                ${title}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:15px;line-height:1.6;color:#243B53;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#627D98;">
              <p style="margin:0 0 6px 0;">
                <strong>Club de Socios Or Israel México</strong> · Tecamachalco, Estado de México
              </p>
              <p style="margin:0;">
                Administra tus folios y preferencias en <a href="${baseUrl}/mi-cuenta" style="color:#0B1F3A;font-weight:600;">${baseUrl}/mi-cuenta</a>. Respetamos Shabat y Jaguim en todos nuestros envíos.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmail(params: {
  memberName: string;
  planName: string;
  amountMxn: number;
  ticketsPerMonth: number;
  referralCode: string;
}): { subject: string; html: string; preview: string } {
  const baseUrl = getAppBaseUrl();
  const subject = `¡Bienvenido al Club de Socios Or Israel, ${params.memberName}!`;
  const preview = `Tu suscripción ${params.planName} (${formatMxn(params.amountMxn)}/mes) ya está activa con ${params.ticketsPerMonth} folio(s) mensual(es).`;

  const html = wrapEmailLayout(
    "¡Shalom! Ya eres socio mensual de Or Israel México",
    "Bienvenida Oficial",
    `
      <p style="margin:0 0 16px 0;">Hola <strong>${params.memberName}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Muchas gracias por sumarte como <strong>${params.planName}</strong> (${formatMxn(params.amountMxn)}/mes). Tu aportación recurrente sostiene las tefilot diarias, los desayunos después de Shajarit, las clases de Torá, el Irgún infantil y las seudot de Shabat en nuestro shul de Tecamachalco.
      </p>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 20px;margin:20px 0;">
        <div style="font-size:12px;color:#627D98;text-transform:uppercase;font-weight:700;margin-bottom:6px;">Resumen de tu membresía</div>
        <ul style="margin:0;padding-left:18px;color:#102A43;">
          <li><strong>Plan:</strong> ${params.planName}</li>
          <li><strong>Aportación mensual:</strong> ${formatMxn(params.amountMxn)} MXN</li>
          <li><strong>Folios automáticos cada mes:</strong> ${params.ticketsPerMonth}</li>
          <li><strong>Tu código de referidos (+1 folio extra):</strong> <span style="font-family:monospace;font-weight:700;">${params.referralCode}</span></li>
        </ul>
      </div>
      <p style="margin:24px 0 0 0;">
        <a href="${baseUrl}/mi-cuenta" style="display:inline-block;background:#0B1F3A;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;font-size:14px;">
          Entrar a mi Portal de Socio
        </a>
      </p>
    `
  );

  return { subject, html, preview };
}

export function buildMonthlyFoliosEmail(params: {
  memberName: string;
  planName: string;
  amountMxn: number;
  monthLabel: string;
  raffleTitle: string;
  closesAt: string;
  folios: string[];
  isPremium: boolean;
}): { subject: string; html: string; preview: string } {
  const baseUrl = getAppBaseUrl();
  const subject = `Tus ${params.folios.length} folios para la Rifa de ${params.monthLabel} — Or Israel México`;
  const preview = `Pago confirmado (${formatMxn(params.amountMxn)}). Folios asignados: ${params.folios.join(", ")}.`;

  const folioBadges = params.folios
    .map(
      (f) =>
        `<span style="display:inline-block;background:#0B1F3A;color:#F7DCA0;font-family:monospace;font-size:15px;font-weight:700;padding:8px 14px;border-radius:8px;margin:4px 6px 4px 0;">${f}</span>`
    )
    .join("");

  const html = wrapEmailLayout(
    `Folios confirmados · ${params.monthLabel}`,
    params.isPremium ? "Recibo + Elegible Upgrade Premium" : "Recibo Mensual Confirmado",
    `
      <p style="margin:0 0 14px 0;">Hola <strong>${params.memberName}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Confirmamos tu aportación mensual de <strong>${formatMxn(params.amountMxn)} MXN</strong> correspondiente al plan <strong>${params.planName}</strong>. Ya estás participando en <strong>${params.raffleTitle}</strong>.
      </p>
      <div style="background:#FFFBF0;border:1px solid #EED79B;border-radius:12px;padding:18px 20px;margin:20px 0;">
        <div style="font-size:12px;color:#8D6517;text-transform:uppercase;font-weight:700;margin-bottom:10px;">
          Tus folios activos (${params.folios.length})
        </div>
        <div>${folioBadges}</div>
        <div style="font-size:13px;color:#627D98;margin-top:12px;">
          Cierre del sorteo: <strong>${formatDateEs(params.closesAt)}</strong>
        </div>
      </div>
      <p style="margin:20px 0 0 0;">
        <a href="${baseUrl}/mi-cuenta" style="display:inline-block;background:#0B1F3A;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;font-size:14px;">
          Ver mis folios y beneficios comunitarios
        </a>
      </p>
    `
  );

  return { subject, html, preview };
}

export function buildPaymentFailedEmail(params: {
  memberName: string;
  planName: string;
  amountMxn: number;
  closesAt: string;
}): { subject: string; html: string; preview: string } {
  const baseUrl = getAppBaseUrl();
  const subject = `Actualiza tu tarjeta para conservar tus folios — Or Israel México`;
  const preview = `Tu banco rechazó el cobro de ${params.planName} (${formatMxn(params.amountMxn)}). Actualiza tu método de pago antes del cierre.`;

  const html = wrapEmailLayout(
    "No pudimos procesar tu aportación mensual",
    "Acción requerida antes del sorteo",
    `
      <p style="margin:0 0 14px 0;">Hola <strong>${params.memberName}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Intentamos procesar tu aportación recurrente de <strong>${params.planName} (${formatMxn(params.amountMxn)} MXN)</strong> mediante Mercado Pago, pero tu banco rechazó el cargo.
      </p>
      <div style="background:#FFF5F5;border:1px solid #FEB2B2;border-radius:12px;padding:16px 20px;margin:20px 0;color:#742A2A;">
        Actualiza tu tarjeta antes del <strong>${formatDateEs(params.closesAt)}</strong> para que tus folios de este mes queden emitidos y no pierdas tu lugar en la rifa.
      </div>
      <p style="margin:20px 0 0 0;">
        <a href="${baseUrl}/mi-cuenta" style="display:inline-block;background:#C6922B;color:#0B1F3A;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;font-size:14px;">
          Actualizar tarjeta en mi cuenta
        </a>
      </p>
    `
  );

  return { subject, html, preview };
}

export function buildRaffleResultsEmail(params: {
  memberName: string;
  monthLabel: string;
  raffleTitle: string;
  winnerName: string;
  winnerFolioCode: string;
  prizeAwarded: string;
  drawHash: string;
  impactSummary: string;
}): { subject: string; html: string; preview: string } {
  const baseUrl = getAppBaseUrl();
  const subject = `¡Resultado oficial de la Rifa de ${params.monthLabel}! — Or Israel México`;
  const preview = `Folio ganador ${params.winnerFolioCode} (${params.winnerName}) · Premio: ${params.prizeAwarded}.`;

  const html = wrapEmailLayout(
    `¡Mazal Tov al ganador de ${params.monthLabel}!`,
    "Resultados Auditables del Sorteo",
    `
      <p style="margin:0 0 14px 0;">Hola <strong>${params.memberName}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Con mucha alegría compartimos el resultado oficial y auditable de <strong>${params.raffleTitle}</strong>:
      </p>
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:12px;padding:18px 20px;margin:20px 0;">
        <div style="font-size:12px;color:#166534;text-transform:uppercase;font-weight:700;margin-bottom:6px;">Folio Ganador Verificado</div>
        <div style="font-family:monospace;font-size:22px;font-weight:800;color:#0B1F3A;margin-bottom:6px;">${params.winnerFolioCode}</div>
        <div style="font-size:15px;color:#102A43;"><strong>Socio:</strong> ${params.winnerName}</div>
        <div style="font-size:14px;color:#243B53;margin-top:4px;"><strong>Premio:</strong> ${params.prizeAwarded}</div>
        <div style="font-size:11px;color:#627D98;font-family:monospace;margin-top:10px;word-break:break-all;">SHA-256: ${params.drawHash}</div>
      </div>
      <p style="margin:0 0 16px 0;">
        <strong>Impacto logrado juntos este mes:</strong> ${params.impactSummary}
      </p>
      <p style="margin:20px 0 0 0;">
        <a href="${baseUrl}/#ganadores" style="display:inline-block;background:#0B1F3A;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;font-size:14px;">
          Ver muro de ganadores y próxima rifa
        </a>
      </p>
    `
  );

  return { subject, html, preview };
}
