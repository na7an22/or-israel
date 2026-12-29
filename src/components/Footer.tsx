import Link from "next/link";
import { MapPin, ShieldCheck, Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-[#071529] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#F2C96B] ring-1 ring-[#D4A039]/40">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-bold text-white">
                  Or Israel México
                </div>
                <div className="text-xs text-slate-400">
                  Club de Socios y Rifas Mensuales
                </div>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Tu aportación mensual recurrente sostiene las tefilot diarias, los
              desayunos después de Shajarit, las clases de Torá, el Irgún
              infantil y las seudot de Shabat en nuestra comunidad de
              Tecamachalco.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#F2C96B]" />
                Tecamachalco, Estado de México
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Respetamos Shabat y Jaguim en todos nuestros envíos
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F2C96B]">
              Plataforma
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/#planes" className="hover:text-white transition-colors">
                  Niveles de Suscripción
                </Link>
              </li>
              <li>
                <Link href="/#beneficios" className="hover:text-white transition-colors">
                  Beneficios y Patrocinadores
                </Link>
              </li>
              <li>
                <Link href="/#ganadores" className="hover:text-white transition-colors">
                  Muro de Ganadores
                </Link>
              </li>
              <li>
                <Link href="/#reglas" className="hover:text-white transition-colors">
                  Reglas y Sorteo Auditable
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F2C96B]">
              Accesos Directos
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/mi-cuenta" className="hover:text-white transition-colors">
                  Portal del Socio
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition-colors">
                  Panel de Administración
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-white transition-colors">
                  Preguntas Frecuentes
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} Or Israel México · Club de Socios
            Comunitario. Pagos procesados de forma segura con Mercado Pago
            México.
          </p>
          <p>Sorteos mensuales con padrón congelado y verificación SHA-256.</p>
        </div>
      </div>
    </footer>
  );
}
