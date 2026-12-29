import { MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { OrIsraelLogo } from "@/components/or-israel-logo";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#06101E] text-slate-300">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-6">
            <Link href="/" className="group inline-flex items-center">
              <OrIsraelLogo
                variant="light"
                size="md"
                showSubtitle
                subtitle="Club de Socios y Rifas Mensuales"
              />
            </Link>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-slate-400">
              Tu aportación mensual recurrente sostiene las tefilot diarias, los
              desayunos después de Shajarit, las clases de Torá, el Irgún
              infantil y las seudot de Shabat en nuestra comunidad de
              Tecamachalco.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#D8B76A]" />
                Tecamachalco, Estado de México
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/90" />
                Guardia Halájica de Shabat y Jaguim activa
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#D8B76A]">
              Plataforma
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li>
                <Link
                  href="/#planes"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Niveles de Suscripción
                </Link>
              </li>
              <li>
                <Link
                  href="/#beneficios"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Beneficios y Patrocinadores
                </Link>
              </li>
              <li>
                <Link
                  href="/#ganadores"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Muro de Ganadores
                </Link>
              </li>
              <li>
                <Link
                  href="/#reglas"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Reglas y Sorteo Auditable
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#D8B76A]">
              Accesos Directos
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li>
                <Link
                  href="/mi-cuenta"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Portal del Socio
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Panel de Administración
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="transition-colors duration-200 hover:text-[#FAF8F3]"
                >
                  Preguntas Frecuentes
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-7 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} Or Israel México · Club de Socios
            Comunitario. Pagos procesados de forma segura con Mercado Pago
            México.
          </p>
          <p className="font-mono-code text-[11px] tracking-wide text-slate-500">
            Padrón congelado · Verificación SHA-256
          </p>
        </div>
      </div>
    </footer>
  );
}
