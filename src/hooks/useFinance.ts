"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { monthStart } from "@/lib/dates";
import type { MonthlyRow } from "@/lib/finance";

export interface Totals { total_income: number; total_expense: number; total_saved: number }

/**
 * Agregados calculados en la base de datos (no descarga el historial completo).
 * RLS + `security invoker` garantizan que solo se suman datos del usuario.
 */
export function useFinance(fromMonthKey: string, withTotals = true) {
  const [totals, setTotals] = useState<Totals>({ total_income: 0, total_expense: 0, total_saved: 0 });
  const [monthly, setMonthly] = useState<MonthlyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const sb = createClient();
    const [m, t] = await Promise.all([
      sb.rpc("finance_monthly", { p_from: monthStart(fromMonthKey) }),
      withTotals ? sb.rpc("finance_totals") : Promise.resolve({ data: null, error: null }),
    ]);
    const err = m.error ?? t.error;
    if (err) setError(err.message);
    else {
      setError(null);
      setMonthly(((m.data ?? []) as MonthlyRow[]).map((r) => ({ ...r, total: Number(r.total) })));
      const row = Array.isArray(t.data) ? t.data[0] : null;
      if (row) setTotals({ total_income: Number(row.total_income), total_expense: Number(row.total_expense), total_saved: Number(row.total_saved) });
    }
    setLoading(false);
  }, [fromMonthKey, withTotals]);

  useEffect(() => { void reload(); }, [reload]);
  return { totals, monthly, loading, error, reload };
}

export function useSavingsProgress() {
  const [saved, setSaved] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const { data } = await createClient().rpc("savings_progress");
    setSaved(new Map(((data ?? []) as { goal_id: string; saved: number }[]).map((r) => [r.goal_id, Number(r.saved)])));
    setLoading(false);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { saved, loading, reload };
}
