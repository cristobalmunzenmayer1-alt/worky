import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://worky-theta.vercel.app").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: ["/", "/registro", "/login", "/terminos", "/privacidad"],
      disallow: ["/api/", "/auth/", "/dashboard", "/gastos", "/ingresos", "/presupuestos", "/ahorros", "/calendario",
        "/objetivos", "/habitos", "/estadisticas", "/configuracion", "/suscripcion", "/admin", "/restablecer", "/configurar"],
    }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
