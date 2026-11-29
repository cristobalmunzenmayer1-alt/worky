"use client";
import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChartPie, PiggyBank, Plus, Target, Wallet,
} from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress, Skeleton, Stat } from "@/components/ui/primitives";
import { IncomeExpenseBars, CategoryDonut } from "@/components/charts/Charts";
import { CategoryList } from "@/components/finance/CategoryList";
import { useCollection } from "@/hooks/useCollection";
import { byCategory, goalProgress, inMonth, monthlySeries, summary, upcomingPayments } from "@/lib/finance";
import { currentMonthKey, dayLabel, daysBetween, monthLabel, todayISO } from "@/lib/dates";
import { expenseLabel, incomeLabel } from "@/lib/categories";
import { money } from "@/lib/format";
import type { Budget, CalendarEvent, Expense, Goal, Income, SavingsContribution, SavingsGoal } from "@/lib/types";

export function Dashboard() {
  const expenses = useCollection<Expense>("expenses", { column: "date" });
  const incomes = useCollection<Income>("incomes", { column: "date" });
  const contributions = useCollection<SavingsContribution>("savings_contributions", { column: "date" });
  const budgets = useCollection<Budget>("budgets", { column: "month" });
  const savings = useCollection<SavingsGoal>("savings_goals");
  const events = useCollection<CalendarEvent>("events", { column: "date", ascending: true });
  const goals = useCollection<Goal>("goals");

  const loading = [expenses, incomes, contributions, budgets, savings, events, goals].some((c) => c.loading);
  const error = [expenses, incomes, contributions, budgets, savings, events, goals].find((c) => c.error)?.error;
  const month = currentMonthKey();

  const data = useMemo(() => ({
    expenses: expenses.rows, incomes: incomes.rows, contributions: contributions.rows,
    budgets: budgets.rows, goals: savings.rows,
  }), [expenses.rows, incomes.rows, contributions.rows, budgets.rows, savings.rows]);

  const s = useMemo(() => summary(data, month), [data, month]);
  const series = useMemo(() => monthlySeries(data, 6), [data]);
  const cats = useMemo(() => byCategory(inMonth(expenses.rows, month)), [expenses.rows, month]);
  const upcoming = useMemo(() => upcomingPayments(events.rows, 5), [events.rows]);
  const savingGoals = useMemo(() => goalProgress(savings.rows, contributions.rows).filter((g) => !g.completed).slice(0, 3), [savings.rows, contributions.rows]);
  const activeGoals = goals.rows.filter((g) => g.status !== "completado").slice(0, 3);

  const recent = useMemo(() => [
    ...expenses.rows.map((r) => ({ id: r.id, type: "gasto" as const, label: r.description || expenseLabel(r.category), sub: expenseLabel(r.category), amount: Number(r.amount), date: r.date, created: r.created_at })),
    ...incomes.rows.map((r) => ({ id: r.id, type: "ingreso" as const, label: r.description || incomeLabel(r.category), sub: incomeLabel(r.category), amount: Number(r.amount), date: r.date, created: r.created_at })),
    ...contributions.rows.map((r) => ({ id: r.id, type: "ahorro" as const, label: savings.rows.find((g) => g.id === r.goal_id)?.name ?? "Aporte a ahorro", sub: "Ahorro", amount: Number(r.amount), date: r.date, created: r.created_at })),
  ].sort((a, b) => b.created.localeCompare(a.created)).slice(0, 6), [expenses.rows, incomes.rows, contributions.rows, savings.rows]);

  const isEmpty = !loading && expenses.rows.length + incomes.rows.length + contributions.rows.length === 0;

  return (
    <>
      <PageHeader title="Dashboard" description={`Resumen de ${monthLabel(month).toLowerCase()}.`}
        action={<>
          <Link href="/ingresos"><Button variant="secondary"><ArrowUpRight className="size-4" />Ingreso</Button></Link>
          <Link href="/gastos"><Button><Plus className="size-4" />Gasto</Button></Link>
        </>} />

      {error && <div className="mb-6"><Alert tone="negative">{error}</Alert></div>}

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
                    <div className={`grid size-8 shrink-0 place-items-center rounded-lg ${r.type === "gasto" ? "bg-black/[0.05] text-ink" : r.type === "ingreso" ? "bg-positive-soft text-positive" : "bg-accent-soft text-accent"}`}>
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
