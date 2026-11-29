"use client";
import { useMemo, useState } from "react";
import { ChartColumn } from "lucide-react";
import { Alert, Card, CardHeader, EmptyState, PageHeader, Progress, Select, Skeleton } from "@/components/ui/primitives";
import { CategoryDonut, IncomeExpenseBars, TrendArea } from "@/components/charts/Charts";
import { CategoryList } from "@/components/finance/CategoryList";
import { useCollection } from "@/hooks/useCollection";
import { byCategory, goalProgress, inMonth, monthlySeries } from "@/lib/finance";
import { currentMonthKey, monthLabel, shiftMonth } from "@/lib/dates";
import { money } from "@/lib/format";
import type { Expense, Income, SavingsContribution, SavingsGoal } from "@/lib/types";

export default function StatsPage() {
  const expenses = useCollection<Expense>("expenses", { column: "date" });
  const incomes = useCollection<Income>("incomes", { column: "date" });
  const contribs = useCollection<SavingsContribution>("savings_contributions", { column: "date" });
  const goals = useCollection<SavingsGoal>("savings_goals");
  const [range, setRange] = useState(6);
  const cur = currentMonthKey();
  const [compareA, setCompareA] = useState(cur);
  const [compareB, setCompareB] = useState(shiftMonth(cur, -1));

  const loading = expenses.loading || incomes.loading || contribs.loading;
  const data = { expenses: expenses.rows, incomes: incomes.rows, contributions: contribs.rows };
  const series = useMemo(() => monthlySeries(data, range), [expenses.rows, incomes.rows, contribs.rows, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const cumulative = useMemo(() => { let acc = 0; return series.map((s) => ({ key: s.key, ahorro: (acc += s.ahorro) })); }, [series]);
  const rangeExpenses = expenses.rows.filter((e) => e.date.slice(0, 7) >= series[0].key);
  const cats = useMemo(() => byCategory(rangeExpenses), [rangeExpenses]); // eslint-disable-line react-hooks/exhaustive-deps
  const totals = series.reduce((a, s) => ({ i: a.i + s.ingresos, g: a.g + s.gastos, s: a.s + s.ahorro }), { i: 0, g: 0, s: 0 });
  const savingsRate = totals.i > 0 ? ((totals.i - totals.g) / totals.i) * 100 : 0;
  const progress = goalProgress(goals.rows, contribs.rows);

  const monthOptions = Array.from({ length: 24 }, (_, i) => shiftMonth(cur, -i));
  const cmp = (k: string) => {
    const e = inMonth(expenses.rows, k).reduce((a, x) => a + Number(x.amount), 0);
    const i = inMonth(incomes.rows, k).reduce((a, x) => a + Number(x.amount), 0);
    return { e, i, cats: byCategory(inMonth(expenses.rows, k)) };
  };
  const A = cmp(compareA), B = cmp(compareB);
  const allCats = Array.from(new Set([...A.cats, ...B.cats].map((c) => c.label)));
  const delta = (a: number, b: number) => (b === 0 ? null : ((a - b) / b) * 100);

  const empty = !loading && expenses.rows.length + incomes.rows.length === 0;

  return (
    <>
      <PageHeader title="Estadísticas" description="Entiende la evolución de tus finanzas."
        action={<Select value={range} onChange={(e) => setRange(Number(e.target.value))} className="w-44" aria-label="Rango">
          <option value={3}>Últimos 3 meses</option><option value={6}>Últimos 6 meses</option><option value={12}>Últimos 12 meses</option>
        </Select>} />

      {expenses.error && <div className="mb-4"><Alert tone="negative">{expenses.error}</Alert></div>}

      {loading ? <Skeleton className="h-96 rounded-[14px]" /> : empty ? (
        <Card><EmptyState icon={ChartColumn} title="Aún no hay datos" description="Registra ingresos y gastos para ver tus estadísticas." /></Card>
      ) : (<>
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-5"><div className="text-[13px] text-muted">Ingresos</div><div className="mt-2 text-2xl font-semibold tabular text-positive">{money(totals.i)}</div></Card>
          <Card className="p-5"><div className="text-[13px] text-muted">Gastos</div><div className="mt-2 text-2xl font-semibold tabular">{money(totals.g)}</div></Card>
          <Card className="p-5"><div className="text-[13px] text-muted">Balance</div><div className={`mt-2 text-2xl font-semibold tabular ${totals.i - totals.g < 0 ? "text-negative" : ""}`}>{money(totals.i - totals.g)}</div></Card>
          <Card className="p-5"><div className="text-[13px] text-muted">Tasa de ahorro</div><div className="mt-2 text-2xl font-semibold tabular">{Math.round(savingsRate)}%</div><div className="mt-1 text-xs text-muted">(ingresos − gastos) / ingresos</div></Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Evolución mensual" description="Ingresos vs. gastos" />
            <div className="px-3 pb-4 pt-2"><IncomeExpenseBars data={series} height={280} /></div>
          </Card>
          <Card>
            <CardHeader title="Gastos por categoría" description={`Últimos ${range} meses`} />
            <div className="p-5">{cats.length ? <><CategoryDonut data={cats} height={170} /><div className="mt-4"><CategoryList data={cats} /></div></> : <p className="py-10 text-center text-sm text-muted">Sin gastos en el período.</p>}</div>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Balance neto mensual" />
            <div className="px-3 pb-4 pt-2"><TrendArea data={series} dataKey="neto" name="Balance" color="#111113" /></div>
          </Card>
          <Card>
            <CardHeader title="Progreso de ahorro" description="Aportes acumulados en el período" />
            <div className="px-3 pb-2 pt-2"><TrendArea data={cumulative} dataKey="ahorro" name="Ahorro acumulado" color="#2f6fed" /></div>
            {progress.length > 0 && <div className="space-y-3 border-t border-line p-5">
              {progress.slice(0, 4).map((p) => (
                <div key={p.goal.id}><div className="mb-1 flex justify-between text-[13px]"><span>{p.goal.name}</span><span className="tabular text-muted">{Math.round(p.pct)}%</span></div><Progress value={p.pct} tone={p.completed ? "positive" : "accent"} /></div>
              ))}
            </div>}
          </Card>
        </div>

        <Card className="mt-6">
          <CardHeader title="Comparación entre meses" />
          <div className="p-5">
            <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
              <Select className="w-48" value={compareA} onChange={(e) => setCompareA(e.target.value)} aria-label="Mes A">{monthOptions.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select>
              <span className="text-muted">vs.</span>
              <Select className="w-48" value={compareB} onChange={(e) => setCompareB(e.target.value)} aria-label="Mes B">{monthOptions.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead><tr className="border-b border-line text-left text-xs text-muted">
                  <th className="pb-2 font-medium">Concepto</th><th className="pb-2 text-right font-medium">{monthLabel(compareA)}</th><th className="pb-2 text-right font-medium">{monthLabel(compareB)}</th><th className="pb-2 text-right font-medium">Variación</th>
                </tr></thead>
                <tbody className="divide-y divide-line">
                  {[{ label: "Ingresos", a: A.i, b: B.i, good: "up" }, { label: "Gastos", a: A.e, b: B.e, good: "down" },
                    ...allCats.map((l) => ({ label: `· ${l}`, a: A.cats.find((c) => c.label === l)?.total ?? 0, b: B.cats.find((c) => c.label === l)?.total ?? 0, good: "down" }))].map((r) => {
                    const d = delta(r.a, r.b);
                    const better = d === null ? null : r.good === "up" ? d >= 0 : d <= 0;
                    return (
                      <tr key={r.label}>
                        <td className={`py-2.5 ${r.label.startsWith("·") ? "pl-3 text-muted" : "font-medium"}`}>{r.label.replace("· ", "")}</td>
                        <td className="py-2.5 text-right tabular">{money(r.a)}</td>
                        <td className="py-2.5 text-right tabular text-muted">{money(r.b)}</td>
                        <td className={`py-2.5 text-right tabular ${better === null ? "text-faint" : better ? "text-positive" : "text-negative"}`}>{d === null ? "—" : `${d > 0 ? "+" : ""}${Math.round(d)}%`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      </>)}
    </>
  );
}
