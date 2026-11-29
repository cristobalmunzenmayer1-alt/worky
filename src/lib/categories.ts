import type { ExpenseCategory, IncomeCategory } from "./types";

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; color: string }[] = [
  { value: "alimentacion", label: "Alimentación", color: "#2f6fed" },
  { value: "transporte", label: "Transporte", color: "#0ea5a4" },
  { value: "entretenimiento", label: "Entretenimiento", color: "#8b5cf6" },
  { value: "compras", label: "Compras", color: "#f59e0b" },
  { value: "educacion", label: "Educación", color: "#10b981" },
  { value: "salud", label: "Salud", color: "#ef4444" },
  { value: "hogar", label: "Hogar", color: "#64748b" },
  { value: "otros", label: "Otros", color: "#a1a1aa" },
];

export const INCOME_CATEGORIES: { value: IncomeCategory; label: string }[] = [
  { value: "sueldo", label: "Sueldo" },
  { value: "freelance", label: "Freelance" },
  { value: "negocio", label: "Negocio" },
  { value: "inversiones", label: "Inversiones" },
  { value: "regalo", label: "Regalo" },
  { value: "reembolso", label: "Reembolso" },
  { value: "otros", label: "Otros" },
];

export const expenseLabel = (c: string) =>
  EXPENSE_CATEGORIES.find((x) => x.value === c)?.label ?? c;
export const expenseColor = (c: string) =>
  EXPENSE_CATEGORIES.find((x) => x.value === c)?.color ?? "#a1a1aa";
export const incomeLabel = (c: string) =>
  INCOME_CATEGORIES.find((x) => x.value === c)?.label ?? c;
