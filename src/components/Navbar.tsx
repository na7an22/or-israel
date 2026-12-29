"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Menu, ShieldCheck, UserCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { EDITORIAL_EASE } from "@/components/motion-primitives";
import { OrIsraelLogo } from "@/components/or-israel-logo";

const PUBLIC_LINKS = [
  { href: "/#impacto", label: "Impacto" },
  { href: "/#planes", label: "Planes" },
  { href: "/#beneficios", label: "Beneficios" },
  { href: "/#ganadores", label: "Ganadores" },
  { href: "/#reglas", label: "Transparencia" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#09172A]/[0.07] bg-[#F8F6F1]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="group inline-flex items-center">
          <OrIsraelLogo
            variant="dark"
            size="md"
            showSubtitle
            subtitle="Tecamachalco · Club de Socios"
          />
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-7 lg:flex"
        >
          {PUBLIC_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="relative py-1 text-[13px] font-medium tracking-[0.01em] text-[#4D596A] transition-colors duration-200 hover:text-[#09172A] after:absolute after:bottom-0 after:left-0 after:h-[1px] after:w-0 after:bg-[#C49B45] after:transition-all after:duration-300 hover:after:w-full"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/mi-cuenta"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 ${
              pathname === "/mi-cuenta"
                ? "bg-[#09172A]/[0.07] text-[#09172A]"
                : "text-[#4D596A] hover:bg-[#09172A]/[0.04] hover:text-[#09172A]"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 text-[#9A7426]" />
            Mi Cuenta
          </Link>
          <Link
            href="/admin"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 ${
              pathname === "/admin"
                ? "bg-[#09172A]/[0.07] text-[#09172A]"
                : "text-[#4D596A] hover:bg-[#09172A]/[0.04] hover:text-[#09172A]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#647080]" />
            Admin
          </Link>
          <Link
            href="/#planes"
            className="ml-1 inline-flex items-center justify-center rounded-full bg-[#09172A] px-5 py-2.5 text-[13px] font-medium tracking-[0.01em] text-[#FAF8F3] transition-all duration-200 hover:bg-[#132946] active:scale-[0.98]"
          >
            Hacerme Socio
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#09172A]/[0.1] bg-white/70 text-[#09172A] transition hover:bg-white md:hidden"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <Menu className="h-4 w-4" />
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            key="mobile-nav"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            className="overflow-hidden border-t border-[#09172A]/[0.07] bg-[#F8F6F1]/95 backdrop-blur-xl md:hidden"
          >
            <div className="flex flex-col gap-1 px-5 pb-6 pt-4">
              {PUBLIC_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#09172A]/80 transition hover:bg-[#09172A]/[0.04] hover:text-[#09172A]"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-2 h-px bg-[#09172A]/[0.08]" />
              <Link
                href="/mi-cuenta"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#09172A] transition hover:bg-[#09172A]/[0.04]"
              >
                <UserCheck className="h-4 w-4 text-[#9A7426]" />
                Portal del Socio
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#09172A] transition hover:bg-[#09172A]/[0.04]"
              >
                <ShieldCheck className="h-4 w-4 text-[#647080]" />
                Panel de Administración
              </Link>
              <Link
                href="/#planes"
                onClick={() => setMobileOpen(false)}
                className="mt-3 inline-flex items-center justify-center rounded-full bg-[#09172A] px-5 py-3 text-sm font-medium text-[#FAF8F3] transition hover:bg-[#132946]"
              >
                Hacerme Socio Ahora
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
