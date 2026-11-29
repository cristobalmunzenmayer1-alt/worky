import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./supabase/fetch-all";
import { budgetStatus, byCategory, goalProgress, inMonth, monthlySeries, summary, topExpenses } from "./finance";
import { currentMonthKey, shiftMonth, todayISO } from "./dates";
import { expenseLabel, incomeLabel } from "./categories";
import type { Budget, CalendarEvent, Expense, Goal, Income, SavingsContribution, SavingsGoal } from "./types";

/**
 * Construye un resumen de los datos REALES del usuario para WORKY AI.
 * Se consulta con el cliente del usuario, así que RLS garantiza que solo
 * se lean sus propios registros.
 */
export async function buildFinancialContext(supabase: SupabaseClient) {
  const [expenses, incomes, contributions, budgets, savingsGoals, events, goals] = await Promise.all([
    fetchAll<Expense>(supabase, "expenses", { column: "date" }),
    fetchAll<Income>(supabase, "incomes", { column: "date" }),
    fetchAll<SavingsContribution>(supabase, "savings_contributions", { column: "date" }),
    fetchAll<Budget>(supabase, "budgets", { column: "month" }),
    fetchAll<SavingsGoal>(supabase, "savings_goals"),
    fetchAll<CalendarEvent>(supabase, "events", { column: "date", ascending: true }),
    fetchAll<Goal>(supabase, "goals"),
  ]);

  const month = currentMonthKey();
  const prev = shiftMonth(month, -1);
  const s = summary({ expenses, incomes, contributions, budgets, goals: savingsGoals }, month);
  const thisMonth = inMonth(expenses, month);
  const lastMonth = inMonth(expenses, prev);
  const recentCutoff = shiftMonth(month, -2);

  const context = {
    fecha_actual: todayISO(),
    moneda: "CLP",
    mes_actual: month,
    totales_historicos: {
      ingresos: incomes.reduce((a, x) => a + Number(x.amount), 0),
      gastos: expenses.reduce((a, x) => a + Number(x.amount), 0),
      ahorrado_en_metas: s.totalSaved,
      saldo_disponible: s.balance,
      cantidad_gastos: expenses.length,
      cantidad_ingresos: incomes.length,
    },
    mes_actual_resumen: {
      ingresos: s.monthIncome,
      gastos: s.monthExpense,
      gastos_por_categoria: byCategory(thisMonth).map((c) => ({ categoria: c.label, total: c.total })),
      gastos_mas_altos: topExpenses(thisMonth, 8).map((e) => ({ fecha: e.date, monto: Number(e.amount), categoria: expenseLabel(e.category), descripcion: e.description })),
    },
    mes_anterior_resumen: {
      mes: prev,
      ingresos: inMonth(incomes, prev).reduce((a, x) => a + Number(x.amount), 0),
      gastos: lastMonth.reduce((a, x) => a + Number(x.amount), 0),
      gastos_por_categoria: byCategory(lastMonth).map((c) => ({ categoria: c.label, total: c.total })),
    },
    evolucion_12_meses: monthlySeries({ expenses, incomes, contributions }, 12).map((m) => ({ mes: m.key, ingresos: m.ingresos, gastos: m.gastos, ahorro: m.ahorro })),
    presupuestos_mes_actual: budgetStatus(budgets, expenses, month).map((b) => ({
      categoria: expenseLabel(b.budget.category), limite: b.limit, gastado: b.spent, disponible: b.remaining, porcentaje_usado: Math.round(b.pct),
    })),
    metas_de_ahorro: goalProgress(savingsGoals, contributions).map((g) => ({
      nombre: g.goal.name, objetivo: Number(g.goal.target_amount), ahorrado: g.saved, porcentaje: Math.round(g.pct), fecha_objetivo: g.goal.target_date, completada: g.completed,
    })),
    proximos_eventos: events.filter((e) => !e.done && e.date >= todayISO()).slice(0, 15).map((e) => ({ fecha: e.date, titulo: e.title, tipo: e.kind, monto: e.amount })),
    objetivos_personales: goals.map((g) => ({ titulo: g.title, estado: g.status, progreso: g.progress, fecha_objetivo: g.target_date })),
    movimientos_ultimos_3_meses: {
      gastos: expenses.filter((e) => e.date.slice(0, 7) >= recentCutoff).slice(0, 300).map((e) => ({ f: e.date, m: Number(e.amount), c: expenseLabel(e.category), d: e.description })),
      ingresos: incomes.filter((e) => e.date.slice(0, 7) >= recentCutoff).slice(0, 100).map((e) => ({ f: e.date, m: Number(e.amount), c: incomeLabel(e.category), d: e.description })),
    },
  };
  return { context, isEmpty: expenses.length + incomes.length + contributions.length + budgets.length === 0 };
}
