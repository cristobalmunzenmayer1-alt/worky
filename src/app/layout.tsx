import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WORKY — Tu vida, tus finanzas, todo en orden.", template: "%s · WORKY" },
  description:
    "WORKY reúne gastos, ingresos, presupuestos, ahorros, objetivos, hábitos y tareas en un solo lugar. Con WORKY AI para entender tus finanzas.",
  applicationName: "WORKY",
};

export const viewport: Viewport = { themeColor: "#f7f7f5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
