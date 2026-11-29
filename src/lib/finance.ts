import type { Budget, CalendarEvent, Expense, Income, SavingsContribution, SavingsGoal } from "./types";
import { currentMonthKey, monthKey, shiftMonth, todayISO } from "./dates";
import { EXPENSE_CATEGORIES } from "./categories";

const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + Number(x.amount), 0);

export interface FinanceData {
  expenses: Expense[];
  incomes: Income[];
  contributions: SavingsContribution[];
  budgets: Budget[];
  goals: SavingsGoal[];
  events?: CalendarEvent[];
}

export function inMonth<T extends { date: string }>(rows: T[], key: string) {
  return rows.filter((r) => monthKey(r.date) === key);
}

/** Totales por categoría de gasto, ordenados de mayor a menor. */
export function byCategory(expenses: Expense[]) {
  const map = new Map<string, number>();
  for (const e of expenses) map.set(e.category, (map.get(e.category) ?? 0) + Number(e.amount));
  return EXPENSE_CATEGORIES.map((c) => ({ category: c.value, label: c.label, color: c.color, total: map.get(c.value) ?? 0 }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
}

/** Serie mensual de ingresos/gastos/ahorro para los últimos `months` meses (incluido el actual). */
export function monthlySeries(data: Pick<FinanceData, "expenses" | "incomes" | "contributions">, months = 6, endKey = currentMonthKey()) {
  const keys = Array.from({ length: months }, (_, i) => shiftMonth(endKey, i - months + 1));
  return keys.map((key) => {
    const ingresos = sum(inMonth(data.incomes, key));
    const gastos = sum(inMonth(data.expenses, key));
    const ahorro = sum(inMonth(data.contributions, key));
    return { key, ingresos, gastos, ahorro, neto: ingresos - gastos };
  });
}

export function goalProgress(goals: SavingsGoal[], contributions: SavingsContribution[]) {
  return goals.map((g) => {
    const saved = sum(contributions.filter((c) => c.goal_id === g.id));
    const pct = g.target_amount > 0 ? Math.min(100, (saved / Number(g.target_amount)) * 100) : 0;
    return { goal: g, saved, pct, completed: saved >= Number(g.target_amount) };
  });
}

export function budgetStatus(budgets: Budget[], expenses: Expense[], key = currentMonthKey()) {
  const monthBudgets = budgets.filter((b) => monthKey(b.month) === key);
  const monthExpenses = inMonth(expenses, key);
  return monthBudgets.map((b) => {
    const spent = sum(monthExpenses.filter((e) => e.category === b.category));
    const limit = Number(b.limit_amount);
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    const level: "ok" | "warn" | "over" = pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";
    return { budget: b, spent, limit, remaining: limit - spent, pct, level };
  });
}

/** Indicadores principales del dashboard. */
export function summary(data: FinanceData, key = currentMonthKey()) {
  const totalIncome = sum(data.incomes);
  const totalExpense = sum(data.expenses);
  const totalSaved = sum(data.contributions);
  const monthIncome = sum(inMonth(data.incomes, key));
  const monthExpense = sum(inMonth(data.expenses, key));
  const budgets = budgetStatus(data.budgets, data.expenses, key);
  const budgetLimit = budgets.reduce((a, b) => a + b.limit, 0);
  const budgetSpent = budgets.reduce((a, b) => a + b.spent, 0);
  return {
    /** Saldo disponible = ingresos − gastos − dinero apartado en ahorros (histórico). */
    balance: totalIncome - totalExpense - totalSaved,
    monthIncome,
    monthExpense,
    totalSaved,
    hasBudget: budgets.length > 0,
    budgetLimit,
    budgetRemaining: budgetLimit - budgetSpent,
    budgets,
  };
}

export function upcomingPayments(events: CalendarEvent[], limit = 5) {
  const today = todayISO();
  return events
    .filter((e) => !e.done && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}

export function topExpenses(expenses: Expense[], limit = 5) {
  return [...expenses].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Utilidades sobre agregados mensuales calculados en la base de datos
// ---------------------------------------------------------------------------
export interface MonthlyRow { month: string; kind: "expense" | "income" | "saving"; category: string; total: number }

const rowMonth = (r: MonthlyRow) => r.month.slice(0, 7);

export function seriesFromMonthly(rows: MonthlyRow[], months: number, endKey = currentMonthKey()) {
  const keys = Array.from({ length: months }, (_, i) => shiftMonth(endKey, i - months + 1));
  return keys.map((key) => {
    const m = rows.filter((r) => rowMonth(r) === key);
    const by = (k: MonthlyRow["kind"]) => m.filter((r) => r.kind === k).reduce((a, r) => a + r.total, 0);
    const ingresos = by("income"), gastos = by("expense"), ahorro = by("saving");
    return { key, ingresos, gastos, ahorro, neto: ingresos - gastos };
  });
}

export function categoriesFromMonthly(rows: MonthlyRow[], keys: string[]) {
  const set = new Set(keys);
  const map = new Map<string, number>();
  for (const r of rows) if (r.kind === "expense" && set.has(rowMonth(r))) map.set(r.category, (map.get(r.category) ?? 0) + r.total);
  return EXPENSE_CATEGORIES.map((c) => ({ category: c.value, label: c.label, color: c.color, total: map.get(c.value) ?? 0 }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
}

export function monthTotal(rows: MonthlyRow[], key: string, kind: MonthlyRow["kind"]) {
  return rows.filter((r) => r.kind === kind && rowMonth(r) === key).reduce((a, r) => a + r.total, 0);
}

export function budgetStatusFromMonthly(budgets: Budget[], rows: MonthlyRow[], key = currentMonthKey()) {
  return budgets.filter((b) => monthKey(b.month) === key).map((b) => {
    const spent = rows.filter((r) => r.kind === "expense" && rowMonth(r) === key && r.category === b.category).reduce((a, r) => a + r.total, 0);
    const limit = Number(b.limit_amount);
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    const level: "ok" | "warn" | "over" = pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";
    return { budget: b, spent, limit, remaining: limit - spent, pct, level };
  });
}
