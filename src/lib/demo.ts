"use client";
import { createClient } from "@/lib/supabase/client";
import { addDays, currentMonthKey, shiftMonth, todayISO } from "@/lib/dates";
import type { ExpenseCategory } from "@/lib/types";

/** Todos los datos de demostración llevan este prefijo para identificarlos y borrarlos. */
export const DEMO = "[Demo]";

function clampToToday(iso: string) {
  const t = todayISO();
  return iso > t ? t : iso;
}

export async function loadDemoData() {
  const sb = createClient();
  const cur = currentMonthKey();
  const months = [shiftMonth(cur, -2), shiftMonth(cur, -1), cur];

  const expenseTemplates: [ExpenseCategory, string, number, number][] = [
    ["alimentacion", "Supermercado", 62000, 4], ["alimentacion", "Almuerzo", 8500, 12],
    ["transporte", "Carga Bip!", 15000, 5], ["transporte", "Bencina", 35000, 18],
    ["entretenimiento", "Streaming", 9990, 3], ["entretenimiento", "Cine", 14000, 21],
    ["compras", "Ropa", 39990, 15], ["hogar", "Cuenta de luz", 28500, 9],
    ["hogar", "Internet", 24990, 10], ["salud", "Farmacia", 12400, 14], ["educacion", "Curso online", 19990, 7],
  ];
  const expenses = months.flatMap((m, mi) => expenseTemplates.map(([category, d, amount, day]) => ({
    category, description: `${DEMO} ${d}`, amount: Math.round(amount * (0.85 + ((mi + day) % 5) * 0.07)),
    date: clampToToday(`${m}-${String(day).padStart(2, "0")}`),
  })));
  const incomes = months.flatMap((m) => [
    { category: "sueldo", description: `${DEMO} Sueldo`, amount: 1150000, date: clampToToday(`${m}-01`) },
    { category: "freelance", description: `${DEMO} Proyecto freelance`, amount: 180000, date: clampToToday(`${m}-20`) },
  ]);

  const e1 = await sb.from("expenses").insert(expenses);
  if (e1.error) throw new Error(e1.error.message);
  const e2 = await sb.from("incomes").insert(incomes);
  if (e2.error) throw new Error(e2.error.message);

  const { data: goals, error: e3 } = await sb.from("savings_goals").insert([
    { name: `${DEMO} Fondo de emergencia`, target_amount: 1500000, target_date: addDays(todayISO(), 240) },
    { name: `${DEMO} Viaje al sur`, target_amount: 600000, target_date: addDays(todayISO(), 120) },
  ]).select("id");
  if (e3) throw new Error(e3.message);
  if (goals && goals.length === 2) {
    const contribs = months.flatMap((m) => [
      { goal_id: goals[0].id, amount: 100000, date: clampToToday(`${m}-02`), note: DEMO },
      { goal_id: goals[1].id, amount: 50000, date: clampToToday(`${m}-02`), note: DEMO },
    ]);
    const e4 = await sb.from("savings_contributions").insert(contribs);
    if (e4.error) throw new Error(e4.error.message);
  }

  await sb.from("events").insert([
    { title: `${DEMO} Dividendo`, kind: "pago", date: addDays(todayISO(), 5), amount: 420000 },
    { title: `${DEMO} Tarjeta de crédito`, kind: "pago", date: addDays(todayISO(), 12), amount: 185000 },
    { title: `${DEMO} Cumpleaños de mamá`, kind: "fecha", date: addDays(todayISO(), 18) },
  ]);
  await sb.from("goals").insert([
    { title: `${DEMO} Aprender inglés`, description: "Llegar a nivel B2", status: "en_progreso", progress: 35, target_date: addDays(todayISO(), 180) },
    { title: `${DEMO} Correr 10K`, description: "", status: "pendiente", progress: 0 },
  ]);
  await sb.from("habits").insert([{ name: `${DEMO} Leer 20 minutos` }, { name: `${DEMO} Ejercicio` }]);
  await sb.from("tasks").insert([
    { title: `${DEMO} Renovar seguro del auto`, due_date: addDays(todayISO(), 3) },
    { title: `${DEMO} Revisar boletas del mes` },
  ]);
}

export async function removeDemoData() {
  const sb = createClient();
  const like = `${DEMO}%`;
  const ops = [
    sb.from("expenses").delete().like("description", like),
    sb.from("incomes").delete().like("description", like),
    sb.from("savings_goals").delete().like("name", like),
    sb.from("savings_contributions").delete().eq("note", DEMO),
    sb.from("events").delete().like("title", like),
    sb.from("goals").delete().like("title", like),
    sb.from("habits").delete().like("name", like),
    sb.from("tasks").delete().like("title", like),
  ];
  const results = await Promise.all(ops);
  const err = results.find((r) => r.error)?.error;
  if (err) throw new Error(err.message);
}
