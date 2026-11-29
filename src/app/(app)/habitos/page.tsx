"use client";
import { useMemo, useState } from "react";
import { Check, Flame, ListChecks, Plus, Repeat, Trash2 } from "lucide-react";
import { Alert, Button, Card, CardHeader, EmptyState, Input, PageHeader, Progress, cn } from "@/components/ui/primitives";
import { useCollection, translateError } from "@/hooks/useCollection";
import { createClient } from "@/lib/supabase/client";
import { addDays, dayLabel, parseISODate, todayISO, weekStart } from "@/lib/dates";
import type { Habit, HabitLog, Task } from "@/lib/types";

const DOW = ["L", "M", "M", "J", "V", "S", "D"];

export default function HabitsPage() {
  const habits = useCollection<Habit>("habits", { column: "created_at", ascending: true });
  const since = addDays(todayISO(), -60);
  const logs = useCollection<HabitLog>("habit_logs", { column: "date" }, { apply: (q) => q.gte("date", since), key: since });
  const tasks = useCollection<Task>("tasks");
  const [newHabit, setNewHabit] = useState("");
  const [newTask, setNewTask] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const today = todayISO();
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i)), [today]);
  const logSet = useMemo(() => new Set(logs.rows.map((l) => `${l.habit_id}:${l.date}`)), [logs.rows]);

  const weekDone = habits.rows.reduce((a, h) => a + week.filter((d) => d <= today && logSet.has(`${h.id}:${d}`)).length, 0);
  const weekPossible = habits.rows.length * week.filter((d) => d <= today).length;
  const weekTasksDone = tasks.rows.filter((t) => t.done && t.completed_at && t.completed_at.slice(0, 10) >= week[0]).length;

  function streak(habitId: string) {
    let n = 0;
    let d = logSet.has(`${habitId}:${today}`) ? today : addDays(today, -1);
    while (logSet.has(`${habitId}:${d}`)) { n++; d = addDays(d, -1); }
    return n;
  }

  async function toggleLog(h: Habit, date: string) {
    if (date > today) return;
    const key = `${h.id}:${date}`;
    setBusy(key);
    try {
      const sb = createClient();
      const existing = logs.rows.find((l) => l.habit_id === h.id && l.date === date);
      const { error } = existing
        ? await sb.from("habit_logs").delete().eq("id", existing.id)
        : await sb.from("habit_logs").insert({ habit_id: h.id, date });
      if (error) throw new Error(translateError(error.message));
      await logs.reload();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }

  async function addHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!newHabit.trim()) return;
    try { await habits.insert({ name: newHabit.trim() }); setNewHabit(""); } catch (x) { setErr((x as Error).message); }
  }
  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTask.trim()) return;
    try { await tasks.insert({ title: newTask.trim(), due_date: taskDue || null }); setNewTask(""); setTaskDue(""); } catch (x) { setErr((x as Error).message); }
  }
  async function toggleTask(t: Task) {
    try { await tasks.update(t.id, { done: !t.done, completed_at: t.done ? null : new Date().toISOString() }); } catch (x) { setErr((x as Error).message); }
  }

  const pending = tasks.rows.filter((t) => !t.done).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const done = tasks.rows.filter((t) => t.done).slice(0, 10);

  return (
    <>
      <PageHeader title="Hábitos y tareas" description="Construye rutinas y mantén tus pendientes bajo control." />
      {(err || habits.error || tasks.error) && <div className="mb-4"><Alert tone="negative">{err ?? habits.error ?? tasks.error}</Alert></div>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="text-[13px] text-muted">Cumplimiento semanal</div>
          <div className="mt-2 text-2xl font-semibold tabular">{weekPossible ? Math.round((weekDone / weekPossible) * 100) : 0}%</div>
          <Progress className="mt-3" value={weekPossible ? (weekDone / weekPossible) * 100 : 0} tone="positive" />
        </Card>
        <Card className="p-5"><div className="text-[13px] text-muted">Hábitos marcados esta semana</div><div className="mt-2 text-2xl font-semibold tabular">{weekDone}</div></Card>
        <Card className="p-5"><div className="text-[13px] text-muted">Tareas completadas esta semana</div><div className="mt-2 text-2xl font-semibold tabular">{weekTasksDone}</div></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Hábitos" description="Toca un día para marcarlo." />
          <div className="p-5">
            <form onSubmit={addHabit} className="mb-5 flex gap-2">
              <Input value={newHabit} onChange={(e) => setNewHabit(e.target.value)} maxLength={120} placeholder="Nuevo hábito, ej: leer 20 minutos" aria-label="Nuevo hábito" />
              <Button type="submit" disabled={!newHabit.trim()}><Plus className="size-4" /><span className="hidden sm:inline">Agregar</span></Button>
            </form>
            {habits.rows.length === 0 ? <EmptyState icon={Repeat} title="Sin hábitos" description="Agrega un hábito que quieras repetir cada día." /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-faint">
                      <th className="pb-2 text-left font-medium">Hábito</th>
                      {week.map((d, i) => <th key={d} className={cn("pb-2 font-medium", d === today && "text-ink")}>{DOW[i]}<div className="text-[10px] normal-case">{parseISODate(d).getDate()}</div></th>)}
                      <th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {habits.rows.map((h) => {
                      const s = streak(h.id);
                      return (
                        <tr key={h.id} className="group">
                          <td className="py-2.5 pr-3">
                            <div className="font-medium">{h.name}</div>
                            {s > 0 && <div className="flex items-center gap-1 text-xs text-warning"><Flame className="size-3" />{s} {s === 1 ? "día" : "días"} seguidos</div>}
                          </td>
                          {week.map((d) => {
                            const on = logSet.has(`${h.id}:${d}`);
                            const future = d > today;
                            return (
                              <td key={d} className="py-2.5 text-center">
                                <button disabled={future || busy === `${h.id}:${d}`} onClick={() => toggleLog(h, d)} aria-label={`${h.name} ${dayLabel(d)}`} aria-pressed={on}
                                  className={cn("mx-auto grid size-8 place-items-center rounded-lg border transition",
                                    on ? "border-positive bg-positive text-white" : "border-line-strong hover:border-ink", future && "opacity-30")}>
                                  {on && <Check className="size-4" strokeWidth={3} />}
                                </button>
                              </td>
                            );
                          })}
                          <td className="pl-2 text-right">
                            <button onClick={async () => { if (confirm(`¿Eliminar el hábito "${h.name}"?`)) { try { await habits.remove(h.id); } catch (x) { setErr((x as Error).message); } } }}
                              className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative sm:opacity-0 sm:group-hover:opacity-100" aria-label="Eliminar hábito"><Trash2 className="size-4" /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Tareas" description={`${pending.length} pendientes`} />
          <div className="p-5">
            <form onSubmit={addTask} className="mb-5 space-y-2">
              <Input value={newTask} onChange={(e) => setNewTask(e.target.value)} maxLength={200} placeholder="Nueva tarea" aria-label="Nueva tarea" />
              <div className="flex gap-2">
                <Input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} aria-label="Fecha límite (opcional)" />
                <Button type="submit" disabled={!newTask.trim()}><Plus className="size-4" />Agregar</Button>
              </div>
            </form>
            {tasks.rows.length === 0 ? <EmptyState icon={ListChecks} title="Sin tareas" description="Anota lo que tienes pendiente." /> : (
              <>
                <ul className="space-y-1">{pending.map((t) => <TaskRow key={t.id} t={t} today={today} onToggle={toggleTask} onDelete={async () => { try { await tasks.remove(t.id); } catch (x) { setErr((x as Error).message); } }} />)}</ul>
                {done.length > 0 && (<>
                  <div className="mb-1 mt-5 text-[11px] font-medium uppercase tracking-wide text-faint">Completadas</div>
                  <ul className="space-y-1">{done.map((t) => <TaskRow key={t.id} t={t} today={today} onToggle={toggleTask} onDelete={async () => { try { await tasks.remove(t.id); } catch (x) { setErr((x as Error).message); } }} />)}</ul>
                </>)}
              </>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

function TaskRow({ t, today, onToggle, onDelete }: { t: Task; today: string; onToggle: (t: Task) => void; onDelete: () => void }) {
  const overdue = !t.done && t.due_date && t.due_date < today;
  return (
    <li className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-black/[0.02]">
      <button onClick={() => onToggle(t)} aria-label={t.done ? "Marcar pendiente" : "Completar"}
        className={cn("grid size-5 shrink-0 place-items-center rounded-full border transition", t.done ? "border-positive bg-positive text-white" : "border-line-strong hover:border-ink")}>
        {t.done && <Check className="size-3" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-sm", t.done && "text-muted line-through")}>{t.title}</div>
        {t.due_date && <div className={cn("text-xs", overdue ? "text-negative" : "text-muted")}>{overdue ? "Vencida · " : ""}{dayLabel(t.due_date)}</div>}
      </div>
      <button onClick={onDelete} className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative sm:opacity-0 sm:group-hover:opacity-100" aria-label="Eliminar tarea"><Trash2 className="size-4" /></button>
    </li>
  );
}
