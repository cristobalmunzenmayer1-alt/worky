"use client";
import { useMemo } from "react";
import { useCollection } from "./useCollection";
import { recentFortnights, scoreFortnight, type FortnightScore } from "@/lib/score";
import type { Budget, Expense, Habit, HabitLog, Income, SavingsContribution, SavingsGoal, Task } from "@/lib/types";

/** Carga solo lo necesario para las últimas `count` quincenas y calcula sus puntajes. */
export function useScores(count = 7) {
  const fortnights = useMemo(() => recentFortnights(count), [count]);
  const from = fortnights[fortnights.length - 1].start;
  const fromMonth = from.slice(0, 7) + "-01";
  const f = (apply: (q: any) => any) => ({ apply, key: from }); // eslint-disable-line @typescript-eslint/no-explicit-any

  const incomes = useCollection<Income>("incomes", { column: "date" }, f((q) => q.gte("date", from)));
  const expenses = useCollection<Expense>("expenses", { column: "date" }, f((q) => q.gte("date", fromMonth)));
  const contributions = useCollection<SavingsContribution>("savings_contributions", { column: "date" });
  const budgets = useCollection<Budget>("budgets", { column: "month" }, f((q) => q.gte("month", fromMonth)));
  const goals = useCollection<SavingsGoal>("savings_goals");
  const habits = useCollection<Habit>("habits", { column: "created_at", ascending: true });
  const habitLogs = useCollection<HabitLog>("habit_logs", { column: "date" }, f((q) => q.gte("date", from)));
  const tasks = useCollection<Task>("tasks", { column: "created_at" }, f((q) => q.gte("due_date", from)));

  const all = [incomes, expenses, contributions, budgets, goals, habits, habitLogs, tasks];
  const loading = all.some((c) => c.loading);
  const error = all.find((c) => c.error)?.error ?? null;

  const scores: FortnightScore[] = useMemo(() => {
    if (loading) return [];
    const data = {
      incomes: incomes.rows, expenses: expenses.rows, contributions: contributions.rows, budgets: budgets.rows,
      goals: goals.rows, habits: habits.rows, habitLogs: habitLogs.rows, tasks: tasks.rows,
    };
    return fortnights.map((fn) => scoreFortnight(fn, data));
  }, [loading, fortnights, incomes.rows, expenses.rows, contributions.rows, budgets.rows, goals.rows, habits.rows, habitLogs.rows, tasks.rows]);

  return { scores, loading, error };
}
