import type { MetadataRoute } from "next";

/** Permite instalar WORKY como app en el celular o el computador (ícono en la pantalla de inicio). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "WORKY — Finanzas y organización personal",
    short_name: "WORKY",
    description: "Tus gastos, ingresos, presupuestos, ahorros, calendario y hábitos en un solo lugar.",
    lang: "es-CL",
    start_url: "/dashboard?app=1",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f7f5",
    theme_color: "#f7f7f5",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Gastos", url: "/gastos", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Cierre del día", url: "/cierre", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
