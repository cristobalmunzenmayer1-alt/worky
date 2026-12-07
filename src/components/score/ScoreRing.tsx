/** Anillo de puntaje (1–100). El color acompaña el nivel. */
export function scoreColor(score: number | null) {
  if (score === null) return "var(--color-faint)";
  if (score >= 85) return "var(--color-positive)";
  if (score >= 70) return "var(--color-accent)";
  if (score >= 50) return "var(--color-warning)";
  return "var(--color-negative)";
}

export function ScoreRing({ score, size = 200, stroke = 14, label }: { score: number | null; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = score === null ? 0 : score / 100;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={score === null ? "Sin puntaje" : `Puntaje ${score} de 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={scoreColor(score)} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold tracking-tight tabular" style={{ fontSize: size * 0.3, lineHeight: 1 }}>{score ?? "—"}</span>
        {label && <span className="mt-1 text-[13px] text-muted">{label}</span>}
      </div>
    </div>
  );
}
