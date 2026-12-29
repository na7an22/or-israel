"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShieldCheck, Sparkles, UserCheck, X } from "lucide-react";
import { useState } from "react";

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
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B1F3A] to-[#173B6C] text-[#F2C96B] shadow-sm ring-1 ring-[#D4A039]/30 transition-transform group-hover:scale-105">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-[#0B1F3A]">
              Or Israel México
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              Club de Socios · Tecamachalco
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {PUBLIC_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-[#0B1F3A]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/mi-cuenta"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              pathname === "/mi-cuenta"
                ? "bg-[#0B1F3A]/10 text-[#0B1F3A]"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Mi Cuenta
          </Link>
          <Link
            href="/admin"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              pathname === "/admin"
                ? "bg-[#0B1F3A]/10 text-[#0B1F3A]"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Admin
          </Link>
          <Link
            href="/#planes"
            className="inline-flex items-center justify-center rounded-xl bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#14335C]"
          >
            Hacerme Socio
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Abrir menú"
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {PUBLIC_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 border-t border-slate-100" />
            <Link
              href="/mi-cuenta"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-100"
            >
              <UserCheck className="h-4 w-4" />
              Portal del Socio (/mi-cuenta)
            </Link>
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-100"
            >
              <ShieldCheck className="h-4 w-4" />
              Panel de Administración (/admin)
            </Link>
            <Link
              href="/#planes"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Hacerme Socio Ahora
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
