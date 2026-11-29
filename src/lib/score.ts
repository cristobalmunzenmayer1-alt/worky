/**
 * Puntaje quincenal de WORKY (1–100).
 *
 * Quincenas: del 1 al 15 y del 16 al último día del mes.
 * Componentes (los que no tienen datos se excluyen y el resto se re-escala):
 *   - Ahorro (30): qué parte de tus ingresos no gastaste.
 *   - Control de gastos (25): gasto del mes hasta el cierre de la quincena vs. presupuesto mensual
 *     o, si no tienes presupuestos, cuánto de tus ingresos se fue en gastos.
 *   - Metas (25): si tus aportes de la quincena van al ritmo que necesitan tus metas de ahorro.
 *   - Hábitos (10): días cumplidos sobre días posibles.
 *   - Tareas (10): tareas con fecha en la quincena que completaste.
 */
import type { Budget, Expense, Habit, HabitLog, Income, SavingsContribution, SavingsGoal, Task } from "./types";
import { addDays, parseISODate, toISODate, todayISO } from "./dates";
import { expenseLabel } from "./categories";

export interface Fortnight { start: string; end: string; key: string; label: string; short: string; closed: boolean }

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];

export function fortnightOf(iso: string): Fortnight {
  const d = parseISODate(iso);
  const y = d.getFullYear(), m = d.getMonth();
  const first = d.getDate() <= 15;
  const last = new Date(y, m + 1, 0).getDate();
  const start = toISODate(new Date(y, m, first ? 1 : 16));
  const end = toISODate(new Date(y, m, first ? 15 : last));
  const half = first ? "1ª" : "2ª";
  return {
    start, end, key: start,
    label: `${half} quincena de ${MONTHS[m]} ${y}`,
    short: `${first ? "1–15" : `16–${last}`} ${MONTHS_SHORT[m]}`,
    closed: end < todayISO(),
  };
}

/** La quincena actual y las `count - 1` anteriores, de la más reciente a la más antigua. */
export function recentFortnights(count: number): Fortnight[] {
  const out: Fortnight[] = [];
  let f = fortnightOf(todayISO());
  for (let i = 0; i < count; i++) {
    out.push(f);
    f = fortnightOf(addDays(f.start, -1));
  }
  return out;
}

export interface ScoreData {
  incomes: Income[]; expenses: Expense[]; contributions: SavingsContribution[];
  budgets: Budget[]; goals: SavingsGoal[]; habits: Habit[]; habitLogs: HabitLog[]; tasks: Task[];
}

export interface Component { key: string; label: string; max: number; points: number | null; detail: string }
export interface GoalPace { name: string; contributed: number; needed: number | null; onTrack: boolean }
export interface FortnightScore {
  fortnight: Fortnight;
  score: number | null;
  level: string;
  components: Component[];
  income: number; expense: number; saved: number; balance: number;
  topCategory: { label: string; total: number } | null;
  goals: GoalPace[];
  tips: string[];
}

const inRange = (d: string, f: Fortnight) => d >= f.start && d <= f.end;
const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + Number(x.amount), 0);
const money = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(Math.round(n));

export function levelFor(score: number | null) {
  if (score === null) return "Sin datos";
  if (score >= 85) return "Excelente";
  if (score >= 70) return "Muy bien";
  if (score >= 50) return "En camino";
  return "A mejorar";
}

export function scoreFortnight(f: Fortnight, d: ScoreData): FortnightScore {
  const lastDay = f.closed ? f.end : (todayISO() < f.end ? todayISO() : f.end);

  const inc = d.incomes.filter((x) => inRange(x.date, f));
  const exp = d.expenses.filter((x) => inRange(x.date, f));
  const con = d.contributions.filter((x) => inRange(x.date, f));
  const income = sum(inc), expense = sum(exp), saved = sum(con);
  const components: Component[] = [];

  // 1. Ahorro: (ingresos − gastos) / ingresos. 20% o más = puntaje completo.
  if (income > 0) {
    const rate = (income - expense) / income;
    const pts = Math.max(0, Math.min(1, rate / 0.2)) * 30;
    components.push({ key: "ahorro", label: "Ahorro", max: 30, points: pts,
      detail: rate >= 0 ? `No gastaste el ${Math.round(rate * 100)}% de tus ingresos.` : `Gastaste ${money(expense - income)} más de lo que ganaste.` });
  } else if (expense > 0) {
    components.push({ key: "ahorro", label: "Ahorro", max: 30, points: 0, detail: "Registraste gastos pero no ingresos en esta quincena." });
  } else {
    components.push({ key: "ahorro", label: "Ahorro", max: 30, points: null, detail: "Sin ingresos ni gastos registrados." });
  }

  // 2. Control de gastos: presupuestos prorrateados a la quincena.
  const monthKey = f.start.slice(0, 7);
  const budgets = d.budgets.filter((b) => b.month.slice(0, 7) === monthKey);
  if (budgets.length > 0) {
    // Gasto del mes hasta el cierre de la quincena vs. el presupuesto mensual completo
    // (así los pagos fijos de inicio de mes, como el arriendo, no castigan la 1ª quincena).
    const monthStartIso = `${monthKey}-01`;
    const mtd = d.expenses.filter((e) => e.date >= monthStartIso && e.date <= lastDay);
    let weighted = 0, totalLimit = 0, over = 0, near = 0;
    for (const b of budgets) {
      const limit = Number(b.limit_amount);
      const spent = sum(mtd.filter((e) => e.category === b.category));
      const ratio = limit > 0 ? spent / limit : 0;
      const s = ratio <= 1 ? 1 : Math.max(0, 1 - (ratio - 1) / 0.3);
      if (ratio > 1) over++; else if (ratio >= 0.9) near++;
      weighted += s * limit; totalLimit += limit;
    }
    const detail = over > 0
      ? `${over} ${over === 1 ? "categoría pasó" : "categorías pasaron"} su presupuesto del mes.`
      : near > 0 ? `Todas dentro del presupuesto; ${near} ${near === 1 ? "está" : "están"} sobre el 90%.` : "Todas tus categorías dentro del presupuesto del mes.";
    components.push({ key: "gastos", label: "Control de gastos", max: 25, points: (weighted / totalLimit) * 25, detail });
  } else if (income > 0) {
    const r = expense / income;
    const s = r <= 0.7 ? 1 : Math.max(0, 1 - (r - 0.7) / 0.5);
    components.push({ key: "gastos", label: "Control de gastos", max: 25, points: s * 25,
      detail: `Tus gastos fueron el ${Math.round(r * 100)}% de tus ingresos. Crea presupuestos para un control más fino.` });
  } else {
    components.push({ key: "gastos", label: "Control de gastos", max: 25, points: null, detail: "Crea presupuestos para medir tus gastos." });
  }

  // 3. Metas: ritmo de aportes vs. lo que necesita cada meta para llegar a tiempo.
  const goalPaces: GoalPace[] = [];
  const activeGoals = d.goals.filter((g) => {
    const total = sum(d.contributions.filter((c) => c.goal_id === g.id && c.date <= f.end));
    return total < Number(g.target_amount) && g.created_at.slice(0, 10) <= f.end;
  });
  for (const g of activeGoals) {
    const savedBefore = sum(d.contributions.filter((c) => c.goal_id === g.id && c.date < f.start));
    const contributed = sum(d.contributions.filter((c) => c.goal_id === g.id && inRange(c.date, f)));
    let needed: number | null = null;
    if (g.target_date && g.target_date > f.start) {
      const fortnightsLeft = Math.max(1, Math.round((parseISODate(g.target_date).getTime() - parseISODate(f.start).getTime()) / (86_400_000 * 15.2)));
      needed = Math.max(0, (Number(g.target_amount) - savedBefore) / fortnightsLeft);
    }
    goalPaces.push({ name: g.name, contributed, needed, onTrack: needed === null ? contributed > 0 : contributed >= needed * 0.95 });
  }
  if (goalPaces.length > 0) {
    const avg = goalPaces.reduce((a, g) => a + (g.needed === null ? (g.contributed > 0 ? 1 : 0.3) : Math.min(1, g.needed === 0 ? 1 : g.contributed / g.needed)), 0) / goalPaces.length;
    const ok = goalPaces.filter((g) => g.onTrack).length;
    components.push({ key: "metas", label: "Metas de ahorro", max: 25, points: avg * 25,
      detail: `${ok} de ${goalPaces.length} ${goalPaces.length === 1 ? "meta va" : "metas van"} al ritmo necesario.` });
  } else {
    components.push({ key: "metas", label: "Metas de ahorro", max: 25, points: null, detail: "Crea una meta de ahorro para medir tu avance." });
  }

  // 4. Hábitos: días cumplidos / días posibles en la quincena.
  const habits = d.habits.filter((h) => h.created_at.slice(0, 10) <= lastDay);
  if (habits.length > 0) {
    let possible = 0;
    for (const h of habits) {
      const from = h.created_at.slice(0, 10) > f.start ? h.created_at.slice(0, 10) : f.start;
      possible += Math.max(0, Math.round((parseISODate(lastDay).getTime() - parseISODate(from).getTime()) / 86_400_000) + 1);
    }
    const ids = new Set(habits.map((h) => h.id));
    const done = d.habitLogs.filter((l) => ids.has(l.habit_id) && l.date >= f.start && l.date <= lastDay).length;
    const r = possible > 0 ? Math.min(1, done / possible) : 0;
    components.push({ key: "habitos", label: "Hábitos", max: 10, points: r * 10, detail: `Cumpliste el ${Math.round(r * 100)}% de tus hábitos.` });
  } else {
    components.push({ key: "habitos", label: "Hábitos", max: 10, points: null, detail: "Agrega hábitos para sumarlos a tu puntaje." });
  }

  // 5. Tareas con fecha dentro de la quincena (hasta hoy).
  const dueTasks = d.tasks.filter((t) => t.due_date && t.due_date >= f.start && t.due_date <= lastDay);
  if (dueTasks.length > 0) {
    const done = dueTasks.filter((t) => t.done).length;
    components.push({ key: "tareas", label: "Tareas", max: 10, points: (done / dueTasks.length) * 10, detail: `Completaste ${done} de ${dueTasks.length} tareas con fecha en la quincena.` });
  } else {
    components.push({ key: "tareas", label: "Tareas", max: 10, points: null, detail: "Sin tareas con fecha en esta quincena." });
  }

  // Puntaje final re-escalado a los componentes con datos.
  const withData = components.filter((c) => c.points !== null);
  const maxAvail = withData.reduce((a, c) => a + c.max, 0);
  const raw = withData.reduce((a, c) => a + (c.points ?? 0), 0);
  const financial = components.filter((c) => ["ahorro", "gastos", "metas"].includes(c.key) && c.points !== null);
  const score = financial.length === 0 ? null : Math.max(1, Math.min(100, Math.round((raw / maxAvail) * 100)));

  // Categoría con más gasto
  const byCat = new Map<string, number>();
  exp.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount)));
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    fortnight: f, score, level: levelFor(score), components,
    income, expense, saved, balance: income - expense - saved,
    topCategory: top ? { label: expenseLabel(top[0]), total: top[1] } : null,
    goals: goalPaces,
    tips: buildTips(components, goalPaces, top ? expenseLabel(top[0]) : null, income, expense),
  };
}

function buildTips(components: Component[], goals: GoalPace[], topCat: string | null, income: number, expense: number) {
  const tips: string[] = [];
  const ratio = (k: string) => {
    const c = components.find((x) => x.key === k);
    return c && c.points !== null ? c.points / c.max : null;
  };
  const ahorro = ratio("ahorro"), gastos = ratio("gastos"), metas = ratio("metas"), habitos = ratio("habitos");
  if (ahorro !== null && ahorro < 0.6 && income > 0) {
    const target = income * 0.2;
    tips.push(`Intenta guardar al menos ${money(target)} la próxima quincena (20% de tus ingresos).`);
  }
  if (gastos !== null && gastos < 0.8 && topCat) tips.push(`${topCat} fue tu mayor gasto. Revisa ese presupuesto antes de la próxima quincena.`);
  if (gastos === null) tips.push("Crea presupuestos por categoría: es la forma más rápida de subir tu puntaje.");
  const behind = goals.filter((g) => !g.onTrack && g.needed);
  if (behind.length > 0) tips.push(`Para llegar a tiempo con "${behind[0].name}" necesitas aportar unos ${money(behind[0].needed!)} por quincena.`);
  if (metas === null) tips.push("Crea una meta de ahorro con fecha: WORKY te dirá cuánto aportar cada quincena.");
  if (habitos !== null && habitos < 0.5) tips.push("Marca tus hábitos cada día: suman puntos y te ayudan a mantener el ritmo.");
  if (tips.length === 0) tips.push(expense > 0 ? "¡Gran quincena! Mantén el ritmo y considera aumentar tus aportes de ahorro." : "Registra tus movimientos para recibir recomendaciones.");
  return tips.slice(0, 3);
}
