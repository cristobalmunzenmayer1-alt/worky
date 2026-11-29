import { ImageResponse } from "next/og";

export const alt = "WORKY — Tu vida, tus finanzas, todo en orden.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f7f7f5", padding: 80, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="72" height="72" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="16" fill="#111113" />
            <path d="M15 22l7.5 21L32 26l9.5 17L49 22" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 8, color: "#111113" }}>WORKY</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, color: "#111113", letterSpacing: -2, lineHeight: 1.05 }}>Tu vida, tus finanzas,</div>
          <div style={{ fontSize: 76, fontWeight: 700, color: "#71717a", letterSpacing: -2, lineHeight: 1.05 }}>todo en orden.</div>
          <div style={{ marginTop: 32, fontSize: 30, color: "#3f3f46" }}>Gastos · Presupuestos · Ahorros · Calendario · Hábitos</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#111113" }}>Prueba gratis · Luego $9.999 CLP/mes</div>
      </div>
    ),
    size,
  );
}
