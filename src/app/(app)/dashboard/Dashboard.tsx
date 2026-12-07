"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChartPie, PiggyBank, Plus, Target, Wallet, Mic } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress, Skeleton, Stat } from "@/components/ui/primitives";
import { IncomeExpenseBars, CategoryDonut } from "@/components/charts/Charts";
import { CategoryList } from "@/components/finance/CategoryList";
import { useCollection } from "@/hooks/useCollection";
import { budgetStatusFromMonthly, categoriesFromMonthly, monthTotal, seriesFromMonthly } from "@/lib/finance";
import { useFinance, useSavingsProgress } from "@/hooks/useFinance";
import { createClient } from "@/lib/supabase/client";
import { ScoreCard } from "@/components/score/ScoreCard";
import { FirstSteps } from "@/components/onboarding/FirstSteps";
import { currentMonthKey, dayLabel, daysBetween, monthLabel, monthStart, shiftMonth, todayISO } from "@/lib/dates";
import { expenseLabel, incomeLabel } from "@/lib/categories";
import { money } from "@/lib/format";
import type { Budget, CalendarEvent, Expense, Goal, Income, SavingsContribution, SavingsGoal } from "@/lib/types";

export function Dashboard() {
  const month = currentMonthKey();
  const today = todayISO();
  const fin = useFinance(shiftMonth(month, -5));
  const progress = useSavingsProgress();
  const budgets = useCollection<Budget>("budgets", { column: "month" }, { apply: (q) => q.eq("month", monthStart(month)), key: month });
  const savings = useCollection<SavingsGoal>("savings_goals");
  const events = useCollection<CalendarEvent>("events", { column: "date", ascending: true }, { apply: (q) => q.eq("done", false).gte("date", today), key: today });
  const goals = useCollection<Goal>("goals", { column: "created_at" }, { apply: (q) => q.neq("status", "completado"), key: "active" });
  const recentData = useRecent();

  const loading = fin.loading || progress.loading || [budgets, savings, events, goals].some((c) => c.loading);
  const error = fin.error ?? [budgets, savings, events, goals].find((c) => c.error)?.error;

  const budgetRows = useMemo(() => budgetStatusFromMonthly(budgets.rows, fin.monthly, month), [budgets.rows, fin.monthly, month]);
  const s = useMemo(() => {
    const budgetLimit = budgetRows.reduce((a, b) => a + b.limit, 0);
    const budgetSpent = budgetRows.reduce((a, b) => a + b.spent, 0);
    return {
      balance: fin.totals.total_income - fin.totals.total_expense - fin.totals.total_saved,
      monthIncome: monthTotal(fin.monthly, month, "income"),
      monthExpense: monthTotal(fin.monthly, month, "expense"),
      totalSaved: fin.totals.total_saved,
      hasBudget: budgetRows.length > 0,
      budgetLimit,
      budgetRemaining: budgetLimit - budgetSpent,
    };
  }, [fin.totals, fin.monthly, budgetRows, month]);
  const series = useMemo(() => seriesFromMonthly(fin.monthly, 6, month), [fin.monthly, month]);
  const cats = useMemo(() => categoriesFromMonthly(fin.monthly, [month]), [fin.monthly, month]);
  const upcoming = events.rows.slice(0, 5);
  const savingGoals = useMemo(() => savings.rows.map((g) => {
    const saved = progress.saved.get(g.id) ?? 0;
    const pct = Number(g.target_amount) > 0 ? Math.min(100, (saved / Number(g.target_amount)) * 100) : 0;
    return { goal: g, saved, pct, completed: saved >= Number(g.target_amount) };
  }).filter((g) => !g.completed).slice(0, 3), [savings.rows, progress.saved]);
  const activeGoals = goals.rows.slice(0, 3);

  const recent = useMemo(() => [
    ...recentData.expenses.map((r) => ({ id: r.id, type: "gasto" as const, label: r.description || expenseLabel(r.category), sub: expenseLabel(r.category), amount: Number(r.amount), date: r.date, created: r.created_at })),
    ...recentData.incomes.map((r) => ({ id: r.id, type: "ingreso" as const, label: r.description || incomeLabel(r.category), sub: incomeLabel(r.category), amount: Number(r.amount), date: r.date, created: r.created_at })),
    ...recentData.contributions.map((r) => ({ id: r.id, type: "ahorro" as const, label: savings.rows.find((g) => g.id === r.goal_id)?.name ?? "Aporte a ahorro", sub: "Ahorro", amount: Number(r.amount), date: r.date, created: r.created_at })),
  ].sort((a, b) => b.created.localeCompare(a.created)).slice(0, 6), [recentData, savings.rows]);

  const isEmpty = !loading && !recentData.loading && recent.length === 0;

  return (
    <>
      <PageHeader title="Dashboard" description={`Resumen de ${monthLabel(month).toLowerCase()}.`}
        action={<>
          <Link href="/cierre"><Button variant="secondary"><Mic className="size-4" />Cierre del día</Button></Link>
          <Link href="/ingresos"><Button variant="secondary"><ArrowUpRight className="size-4" />Ingreso</Button></Link>
          <Link href="/gastos"><Button><Plus className="size-4" />Gasto</Button></Link>
        </>} />

      {error && <div className="mb-6"><Alert tone="negative">{error}</Alert></div>}

      <FirstSteps />
      <ScoreCard />

      {isEmpty && (
        <div className="mb-6">
          <Alert tone="accent" title="Empieza registrando tu primer movimiento">
            Agrega tus ingresos y gastos y el dashboard se actualizará solo. ¿Quieres explorar primero? Carga datos de demostración desde <Link href="/configuracion" className="underline">Configuración</Link>.
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5 [&>*:first-child]:col-span-2 xl:[&>*:first-child]:col-span-1">
        {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[118px] rounded-[14px]" />) : <>
          <Stat label="Saldo disponible" value={money(s.balance)} icon={Wallet} tone={s.balance < 0 ? "negative" : undefined} hint="Ingresos − gastos − ahorros" />
          <Stat label="Ingresos del mes" value={money(s.monthIncome)} icon={ArrowUpRight} />
          <Stat label="Gastos del mes" value={money(s.monthExpense)} icon={ArrowDownRight} />
          <Stat label="Ahorros acumulados" value={money(s.totalSaved)} icon={PiggyBank} />
          <Stat label="Presupuesto restante" value={s.hasBudget ? money(s.budgetRemaining) : "—"} icon={ChartPie}
            tone={s.hasBudget && s.budgetRemaining < 0 ? "negative" : undefined}
            hint={s.hasBudget ? `de ${money(s.budgetLimit)}` : <Link href="/presupuestos" className="underline">Crear presupuesto</Link>} />
        </>}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Ingresos y gastos" description="Últimos 6 meses" action={<Link href="/estadisticas" className="text-[13px] text-muted hover:text-ink">Ver más</Link>} />
          <div className="px-3 pb-4 pt-2">{loading ? <Skeleton className="m-2 h-[240px]" /> : <IncomeExpenseBars data={series} />}</div>
        </Card>
        <Card>
          <CardHeader title="Gastos por categoría" description="Este mes" />
          <div className="p-5">
            {loading ? <Skeleton className="h-[240px]" /> : cats.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted">Sin gastos este mes.</p>
            ) : (<>
              <CategoryDonut data={cats} height={160} />
              <div className="mt-4"><CategoryList data={cats.slice(0, 4)} /></div>
            </>)}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Próximos pagos" action={<Link href="/calendario" className="text-[13px] text-muted hover:text-ink">Calendario</Link>} />
          <div className="p-5 pt-3">
            {upcoming.length === 0 ? <EmptyState icon={CalendarDays} title="Nada pendiente" description="Agrega pagos y fechas importantes en el calendario." /> : (
              <ul className="divide-y divide-line">
                {upcoming.map((e) => {
                  const d = daysBetween(todayISO(), e.date);
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{e.title}</div>
                        <div className="text-xs text-muted">{dayLabel(e.date)} · {d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`}</div>
                      </div>
                      {e.amount ? <span className="text-sm tabular">{money(e.amount)}</span> : <Badge>{e.kind === "pago" ? "Pago" : e.kind === "fecha" ? "Fecha" : "Recordatorio"}</Badge>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Objetivos activos" action={<Link href="/ahorros" className="text-[13px] text-muted hover:text-ink">Ahorros</Link>} />
          <div className="space-y-4 p-5 pt-4">
            {savingGoals.length === 0 && activeGoals.length === 0 && <EmptyState icon={Target} title="Sin objetivos" description="Crea una meta de ahorro o un objetivo personal." />}
            {savingGoals.map((g) => (
              <div key={g.goal.id}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{g.goal.name}</span><span className="tabular text-muted">{Math.round(g.pct)}%</span></div>
                <Progress value={g.pct} />
                <div className="mt-1 text-xs text-muted">{money(g.saved)} de {money(g.goal.target_amount)}</div>
              </div>
            ))}
            {activeGoals.map((g) => (
              <div key={g.id}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{g.title}</span><span className="tabular text-muted">{g.progress}%</span></div>
                <Progress value={g.progress} tone="positive" />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Actividad reciente" />
          <div className="p-5 pt-3">
            {recent.length === 0 ? <p className="py-10 text-center text-sm text-muted">Todavía no hay movimientos.</p> : (
              <ul className="divide-y divide-line">
                {recent.map((r) => (
                  <li key={`${r.type}-${r.id}`} className="flex items-center gap-3 py-2.5">
                    <div className={`grid size-8 shrink-0 place-items-center rounded-lg ${r.type === "gasto" ? "bg-ink/[0.05] text-ink" : r.type === "ingreso" ? "bg-positive-soft text-positive" : "bg-accent-soft text-accent"}`}>
                      {r.type === "gasto" ? <ArrowDownRight className="size-4" /> : r.type === "ingreso" ? <ArrowUpRight className="size-4" /> : <PiggyBank className="size-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{r.label}</div>
                      <div className="text-xs text-muted">{r.sub} · {dayLabel(r.date)}</div>
                    </div>
                    <span className={`text-sm font-medium tabular ${r.type === "ingreso" ? "text-positive" : ""}`}>{r.type === "gasto" ? "−" : "+"}{money(r.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/gastos" className="mt-3 inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">Ver historial <ArrowRight className="size-3.5" /></Link>
          </div>
        </Card>
      </div>
    </>
  );
}

/** Últimos movimientos (solo 6 de cada tipo, no el historial completo). */
function useRecent() {
  const [state, setState] = useState<{ loading: boolean; expenses: Expense[]; incomes: Income[]; contributions: SavingsContribution[] }>(
    { loading: true, expenses: [], incomes: [], contributions: [] });
  useEffect(() => {
    const sb = createClient();
    const q = (t: string) => sb.from(t).select("*").order("created_at", { ascending: false }).limit(6);
    void Promise.all([q("expenses"), q("incomes"), q("savings_contributions")]).then(([e, i, c]) =>
      setState({ loading: false, expenses: (e.data ?? []) as Expense[], incomes: (i.data ?? []) as Income[], contributions: (c.data ?? []) as SavingsContribution[] }));
  }, []);
  return state;
}
