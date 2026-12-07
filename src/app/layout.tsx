import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://worky-theta.vercel.app").replace(/\/$/, "");
const DESCRIPTION =
  "WORKY es la app chilena para ordenar tus finanzas personales: gastos, ingresos, presupuestos, ahorros, calendario de pagos, objetivos, hábitos y tareas en un solo lugar. Prueba gratis.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "WORKY — App para ordenar tus finanzas personales en Chile", template: "%s · WORKY" },
  description: DESCRIPTION,
  applicationName: "WORKY",
  keywords: [
    "WORKY", "app de finanzas personales", "control de gastos", "presupuesto mensual", "ahorro",
    "finanzas personales Chile", "organizar gastos", "app de presupuesto", "metas de ahorro", "hábitos y tareas",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_CL",
    url: SITE_URL,
    siteName: "WORKY",
    title: "WORKY — Tu vida, tus finanzas, todo en orden.",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: "WORKY — Tu vida, tus finanzas, todo en orden.", description: DESCRIPTION },
  robots: { index: true, follow: true },
  appleWebApp: { capable: true, title: "WORKY", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e10" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
