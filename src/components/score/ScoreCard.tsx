"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import { ScoreRing, scoreColor } from "./ScoreRing";
import { useScores } from "@/hooks/useScore";

const LAST_SEEN_KEY = "worky:lastSeenFortnight";

/** Tarjeta del Dashboard: puntaje de la última quincena cerrada y de la actual. */
export function ScoreCard() {
  const { scores, loading } = useScores(2);
  const [unseen, setUnseen] = useState(false);
  const last = scores[1], current = scores[0];

  useEffect(() => {
    if (!last) return;
    try { setUnseen(localStorage.getItem(LAST_SEEN_KEY) !== last.fortnight.key); } catch { setUnseen(false); }
  }, [last]);

  if (loading || !last) return <Skeleton className="mb-6 h-[124px] rounded-[14px]" />;
  if (last.score === null && current.score === null) return null;

  return (
    <Link href="/resumen" className="mb-6 block">
      <Card className="flex items-center gap-5 p-5 transition hover:shadow-lift">
        <ScoreRing score={last.score} size={84} stroke={8} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-semibold">Tu resumen de la {last.fortnight.label}</span>
            {unseen && last.score !== null && <Badge tone="accent">Nuevo</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted">
            {last.score !== null
              ? <>Puntaje <b style={{ color: scoreColor(last.score) }}>{last.score}/100 · {last.level}</b>.</>
              : "Sin datos suficientes en esa quincena."}
            {current.score !== null && <> Quincena actual (parcial): <b className="text-ink">{current.score}/100</b>.</>}
          </p>
        </div>
        <ArrowRight className="size-5 shrink-0 text-muted" />
      </Card>
    </Link>
  );
}
