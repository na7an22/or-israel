export interface ShabbatGuardStatus {
  enabled: boolean;
  isShabbatWindow: boolean;
  timezone: string;
  localTimeLabel: string;
  reason: string;
}

/**
 * Guardia halájica para envíos proactivos en America/Mexico_City (Tecamachalco / CDMX).
 * Pausa notificaciones proactivas desde el viernes a las 17:30 hasta el sábado a las 19:30
 * hora local (ventana conservadora; en producción puede conectarse a Hebcal para horarios
 * exactos de encendido de velas, Havdalá y Jaguim).
 */
export function checkShabbatGuard(now = new Date()): ShabbatGuardStatus {
  const enabled = (process.env.ENABLE_SHABBAT_GUARD ?? "true") !== "false";
  const timezone = "America/Mexico_City";

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number.parseInt(
    parts.find((p) => p.type === "hour")?.value ?? "12",
    10
  );
  const minute = Number.parseInt(
    parts.find((p) => p.type === "minute")?.value ?? "0",
    10
  );
  const minutesOfDay = hour * 60 + minute;

  const isFridayEvening = weekday === "Fri" && minutesOfDay >= 17 * 60 + 30;
  const isSaturdayBeforeHavdala =
    weekday === "Sat" && minutesOfDay < 19 * 60 + 30;

  const isShabbatWindow =
    enabled && (isFridayEvening || isSaturdayBeforeHavdala);

  const localTimeLabel = new Intl.DateTimeFormat("es-MX", {
    timeZone: timezone,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  return {
    enabled,
    isShabbatWindow,
    timezone,
    localTimeLabel,
    reason: isShabbatWindow
      ? "Ventana de Shabat activa en CDMX: los envíos proactivos se encolan para Motzaei Shabat."
      : "Fuera de horario de Shabat: envíos habilitados normalmente.",
  };
}
