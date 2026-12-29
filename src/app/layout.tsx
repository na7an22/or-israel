import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { GrokChatWidget } from "@/components/GrokChatWidget";
import { Navbar } from "@/components/Navbar";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Or Israel México · Club de Socios y Rifas Mensuales",
  description:
    "Sostiene las tefilot diarias, desayunos de Shajarit, clases de Torá, Irgún infantil y seudot de Shabat en Or Israel Tecamachalco, y participa automáticamente en la Rifa del Mes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-MX"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#FAFBFD] text-[#0B1F3A]">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <GrokChatWidget />
      </body>
    </html>
  );
}
