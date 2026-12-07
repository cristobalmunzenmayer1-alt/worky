export type ExpenseCategory =
  | "alimentacion" | "transporte" | "entretenimiento" | "compras"
  | "educacion" | "salud" | "hogar" | "otros";

export type IncomeCategory =
  | "sueldo" | "freelance" | "negocio" | "inversiones" | "regalo" | "reembolso" | "otros";

export interface Expense {
  id: string; user_id: string; amount: number; category: ExpenseCategory;
  description: string; date: string; created_at: string;
}
export interface Income {
  id: string; user_id: string; amount: number; category: IncomeCategory;
  description: string; date: string; created_at: string;
}
export interface Budget {
  id: string; user_id: string; month: string; category: ExpenseCategory;
  limit_amount: number; created_at: string;
}
export interface SavingsGoal {
  id: string; user_id: string; name: string; target_amount: number;
  target_date: string | null; created_at: string;
}
export interface SavingsContribution {
  id: string; user_id: string; goal_id: string; amount: number;
  note: string; date: string; created_at: string;
}
export type EventKind = "pago" | "fecha" | "recordatorio";
export interface CalendarEvent {
  id: string; user_id: string; title: string; kind: EventKind; date: string; time: string | null;
  amount: number | null; notes: string; done: boolean; created_at: string;
}
export type GoalStatus = "pendiente" | "en_progreso" | "completado";
export interface Goal {
  id: string; user_id: string; title: string; description: string;
  target_date: string | null; progress: number; status: GoalStatus; created_at: string;
}
export interface Habit { id: string; user_id: string; name: string; created_at: string; }
export interface HabitLog { id: string; user_id: string; habit_id: string; date: string; created_at: string; }
export interface Task {
  id: string; user_id: string; title: string; due_date: string | null;
  done: boolean; completed_at: string | null; created_at: string;
}
export type SubscriptionStatus = "pending" | "active" | "paused" | "cancelled" | "past_due";
export interface Subscription {
  id: string; user_id: string; provider: string; provider_subscription_id: string | null;
  status: SubscriptionStatus; amount: number; currency: string;
  current_period_end: string | null; created_at: string; updated_at: string;
}
export interface Profile {
  id: string; full_name: string | null; currency: string; created_at: string; updated_at: string;
}

export interface BankDetails {
  id: number; bank: string; account_type: string; account_number: string;
  holder_name: string; holder_rut: string; email: string; updated_at: string;
}
export type PaymentReportStatus = "pending" | "approved" | "rejected";
export interface PaymentReport {
  id: string; user_id: string; amount: number; transfer_date: string; note: string;
  status: PaymentReportStatus; reviewed_at: string | null; created_at: string;
  boleta?: string | null; withdrawal_notice_accepted?: boolean;
}
export interface AdminClient {
  user_id: string; email: string; full_name: string | null; phone: string | null; created_at: string;
  status: SubscriptionStatus | null; current_period_end: string | null; is_admin: boolean;
  state: "admin" | "active" | "trial" | "expired" | "disabled"; due_at: string | null;
  last_report_at: string | null; pending_reports: number; total_approved: number; total_count: number;
}
