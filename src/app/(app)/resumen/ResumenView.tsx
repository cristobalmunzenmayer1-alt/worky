"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CircleCheck, Clock, Gauge, Lightbulb, TrendingDown, TrendingUp } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress, Skeleton } from "@/components/ui/primitives";
import { ScoreRing, scoreColor } from "@/components/score/ScoreRing";
import { useScores } from "@/hooks/useScore";
import { money } from "@/lib/format";

const LAST_SEEN_KEY = "worky:lastSeenFortnight";

export function ResumenView() {
  const { scores, loading, error } = useScores(7);
  // Por defecto: la última quincena cerrada (índice 1). La actual (0) está en curso.
  const [idx, setIdx] = useState(1);

  useEffect(() => {
    if (!scores[1]) return;
    try { localStorage.setItem(LAST_SEEN_KEY, scores[1].fortnight.key); } catch { /* sin almacenamiento */ }
  }, [scores]);

  if (loading || !scores.length) {
    return (<><PageHeader title="Resumen quincenal" /><Skeleton className="h-96 rounded-[14px]" /></>);
  }

  const s = scores[idx];
  const prev = scores[idx + 1];
  const delta = s.score !== null && prev && prev.score !== null ? s.score - prev.score : null;
  const history = [...scores].reverse().map((x) => ({ name: x.fortnight.short, score: x.score ?? 0, real: x.score, closed: x.fortnight.closed }));

  return (
    <>
      <PageHeader title="Resumen quincenal" description="Tu puntaje de 1 a 100 según tus gastos, ahorros, metas, hábitos y tareas." />
      {error && <div className="mb-4"><Alert tone="negative">{error}</Alert></div>}

      <div className="mb-6 flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => setIdx(Math.min(scores.length - 2, idx + 1))} disabled={idx >= scores.length - 2} aria-label="Quincena anterior">
          <ChevronLeft className="size-4" />
        </Button>
        <div className="text-center">
          <div className="text-[15px] font-semibold">{s.fortnight.label}</div>
          <div className="text-xs text-muted">{s.fortnight.closed ? "Quincena cerrada" : "En curso · se actualiza con cada registro"}</div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setIdx(Math.max(0, idx - 1))} disabled={idx === 0} aria-label="Quincena siguiente">
          <ChevronRight className="size-4" />
        </Button>
      </div>

      {s.score === null ? (
        <Card>
          <EmptyState icon={Gauge} title="Aún no hay puntaje para esta quincena"
            description="Registra tus ingresos y gastos, y crea un presupuesto o una meta de ahorro para obtener tu puntaje."
            action={<Link href="/ingresos"><Button>Registrar ingreso</Button></Link>} />
        </Card>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <Card className="flex flex-col items-center p-8 text-center">
              <ScoreRing score={s.score} size={210} label="de 100" />
              <div className="mt-5 text-xl font-semibold" style={{ color: scoreColor(s.score) }}>{s.level}</div>
              {delta !== null && (
                <div className={`mt-2 inline-flex items-center gap-1 text-sm ${delta >= 0 ? "text-positive" : "text-negative"}`}>
                  {delta >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                  {delta >= 0 ? "+" : ""}{delta} vs. quincena anterior
                </div>
              )}
              {!s.fortnight.closed && <Badge tone="accent" className="mt-3"><Clock className="size-3" />Puntaje parcial</Badge>}
            </Card>

            <Card>
              <CardHeader title="Cómo se calcula" description="Cada componente suma puntos a tu puntaje." />
              <ul className="space-y-4 p-5 pt-4">
                {s.components.map((c) => (
                  <li key={c.key}>
                    <div className="mb-1.5 flex items-baseline justify-between text-sm">
                      <span className="font-medium">{c.label}</span>
                      <span className="tabular text-muted">{c.points === null ? "sin datos" : `${Math.round(c.points)} / ${c.max}`}</span>
                    </div>
                    <Progress value={c.points === null ? 0 : (c.points / c.max) * 100}
                      tone={c.points === null ? "accent" : c.points / c.max >= 0.8 ? "positive" : c.points / c.max >= 0.5 ? "accent" : "warning"} />
                    <p className="mt-1.5 text-xs text-muted">{c.detail}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Card className="p-5"><div className="text-[13px] text-muted">Ingresos</div><div className="mt-2 text-xl font-semibold tabular text-positive">{money(s.income)}</div></Card>
            <Card className="p-5"><div className="text-[13px] text-muted">Gastos</div><div className="mt-2 text-xl font-semibold tabular">{money(s.expense)}</div></Card>
            <Card className="p-5"><div className="text-[13px] text-muted">Ahorro e inversión</div><div className="mt-2 text-xl font-semibold tabular">{money(s.saved)}</div></Card>
            <Card className="p-5">
              <div className="text-[13px] text-muted">Mayor gasto</div>
              <div className="mt-2 truncate text-xl font-semibold">{s.topCategory ? s.topCategory.label : "—"}</div>
              {s.topCategory && <div className="text-xs tabular text-muted">{money(s.topCategory.total)}</div>}
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="¿Vas hacia tus metas?" />
              <div className="p-5 pt-3">
                {s.goals.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">No tienes metas de ahorro activas. <Link href="/ahorros" className="underline">Crear una meta</Link></p>
                ) : (
                  <ul className="divide-y divide-line">
                    {s.goals.map((g) => (
                      <li key={g.name} className="flex items-center gap-3 py-3">
                        {g.onTrack ? <CircleCheck className="size-5 shrink-0 text-positive" /> : <Clock className="size-5 shrink-0 text-warning" />}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{g.name}</div>
                          <div className="text-xs text-muted">
                            Aportaste {money(g.contributed)}{g.needed !== null ? ` · necesitas ~${money(g.needed)} por quincena` : ""}
                          </div>
                        </div>
                        <Badge tone={g.onTrack ? "positive" : "warning"}>{g.onTrack ? "A tiempo" : "Atrasada"}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title="Recomendaciones" />
              <ul className="space-y-3 p-5 pt-3">
                {s.tips.map((t) => (
                  <li key={t} className="flex gap-3 text-sm text-ink-2"><Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" />{t}</li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}

      <Card className="mt-6">
        <CardHeader title="Tu evolución" description="Puntaje de las últimas quincenas (en gris, la quincena en curso)" />
        <div className="px-3 pb-4 pt-2">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={history} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} stroke="var(--color-faint)" />
              <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} stroke="var(--color-faint)" />
              <Tooltip cursor={{ fill: "rgba(0,0,0,0.03)" }}
                formatter={(v, _n, p) => [(p.payload as { real: number | null }).real === null ? "Sin datos" : `${v} / 100`, "Puntaje"]} />
              <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {history.map((h) => <Cell key={h.name} fill={h.closed ? scoreColor(h.real) : "var(--color-line-strong)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </>
  );
}
