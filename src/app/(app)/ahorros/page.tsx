"use client";
import { useMemo, useState } from "react";
import { CircleCheck, PiggyBank, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Progress, Skeleton } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useCollection } from "@/hooks/useCollection";
import { goalProgress } from "@/lib/finance";
import { dayLabel, daysBetween, fullDateLabel, todayISO } from "@/lib/dates";
import { money } from "@/lib/format";
import type { SavingsContribution, SavingsGoal } from "@/lib/types";

export default function SavingsPage() {
  const goals = useCollection<SavingsGoal>("savings_goals");
  const contribs = useCollection<SavingsContribution>("savings_contributions", { column: "date" });
  const [tab, setTab] = useState<"pendientes" | "completados">("pendientes");
  const [goalModal, setGoalModal] = useState<{ open: boolean; goal: SavingsGoal | null }>({ open: false, goal: null });
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const progress = useMemo(() => goalProgress(goals.rows, contribs.rows), [goals.rows, contribs.rows]);
  const shown = progress.filter((p) => (tab === "completados" ? p.completed : !p.completed));
  const totalSaved = progress.reduce((a, p) => a + p.saved, 0);
  const loading = goals.loading || contribs.loading;

  async function deleteGoal(g: SavingsGoal) {
    if (!confirm(`¿Eliminar "${g.name}" y todos sus aportes?`)) return;
    try { await goals.remove(g.id); await contribs.reload(); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Ahorros" description="Define metas y registra tus aportes hasta lograrlas."
        action={<Button onClick={() => setGoalModal({ open: true, goal: null })}><Plus className="size-4" />Nueva meta</Button>} />

      {(err || goals.error) && <div className="mb-4"><Alert tone="negative">{err ?? goals.error}</Alert></div>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5"><div className="text-[13px] text-muted">Total ahorrado</div><div className="mt-2 text-2xl font-semibold tabular">{money(totalSaved)}</div></Card>
        <Card className="p-5"><div className="text-[13px] text-muted">Metas en curso</div><div className="mt-2 text-2xl font-semibold tabular">{progress.filter((p) => !p.completed).length}</div></Card>
        <Card className="p-5"><div className="text-[13px] text-muted">Metas logradas</div><div className="mt-2 text-2xl font-semibold tabular">{progress.filter((p) => p.completed).length}</div></Card>
      </div>

      <div className="mb-4 inline-flex rounded-[10px] border border-line bg-surface p-1 text-sm shadow-soft" role="tablist">
        {(["pendientes", "completados"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`rounded-lg px-3.5 py-1.5 capitalize transition ${tab === t ? "bg-ink text-white" : "text-ink-2 hover:bg-black/[0.04]"}`}>{t}</button>
        ))}
      </div>

      {loading ? <Skeleton className="h-48 rounded-[14px]" /> : shown.length === 0 ? (
        <Card><EmptyState icon={PiggyBank}
          title={tab === "pendientes" ? "Sin metas en curso" : "Aún no completas metas"}
          description={tab === "pendientes" ? "Crea una meta: un viaje, un fondo de emergencia, un computador nuevo…" : "Cuando alcances el monto objetivo, tus metas aparecerán aquí."}
          action={tab === "pendientes" ? <Button onClick={() => setGoalModal({ open: true, goal: null })}><Plus className="size-4" />Crear meta</Button> : undefined} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map(({ goal, saved, pct, completed }) => {
            const remaining = Math.max(0, Number(goal.target_amount) - saved);
            const days = goal.target_date ? daysBetween(todayISO(), goal.target_date) : null;
            const monthly = days && days > 0 && remaining > 0 ? remaining / Math.max(1, days / 30.4) : null;
            return (
              <Card key={goal.id} className="group p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{goal.name}</h3>
                      {completed && <Badge tone="positive"><CircleCheck className="size-3" />Lograda</Badge>}
                    </div>
                    {goal.target_date && <p className="mt-0.5 text-xs text-muted">Meta: {fullDateLabel(goal.target_date)}{days !== null && days >= 0 && !completed ? ` · faltan ${days} días` : ""}</p>}
                  </div>
                  <div className="flex gap-1 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                    <button onClick={() => setGoalModal({ open: true, goal })} className="rounded-lg p-1.5 text-muted hover:bg-black/[0.05]" aria-label="Editar meta"><Pencil className="size-4" /></button>
                    <button onClick={() => deleteGoal(goal)} className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative" aria-label="Eliminar meta"><Trash2 className="size-4" /></button>
                  </div>
                </div>
                <div className="mt-5 flex items-baseline justify-between">
                  <span className="text-2xl font-semibold tabular">{money(saved)}</span>
                  <span className="text-sm text-muted tabular">de {money(goal.target_amount)}</span>
                </div>
                <Progress className="mt-3 h-2" value={pct} tone={completed ? "positive" : "accent"} />
                <div className="mt-2 flex justify-between text-xs text-muted">
                  <span>{Math.round(pct)}% completado</span>
                  {!completed && <span>Faltan {money(remaining)}</span>}
                </div>
                {monthly && <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-2">Para llegar a tiempo necesitas ahorrar ~<b className="tabular">{money(monthly)}</b> al mes.</p>}
                <div className="mt-5 flex gap-2">
                  <Button size="sm" onClick={() => setContribGoal(goal)}><Plus className="size-3.5" />Aporte</Button>
                  <Button size="sm" variant="secondary" onClick={() => setHistoryGoal(goal)}>Historial</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={goalModal.open} onClose={() => setGoalModal({ open: false, goal: null })} title={goalModal.goal ? "Editar meta" : "Nueva meta de ahorro"}>
        {goalModal.open && <GoalForm key={goalModal.goal?.id ?? "new"} initial={goalModal.goal} onClose={() => setGoalModal({ open: false, goal: null })}
          onSubmit={async (v) => { if (goalModal.goal) await goals.update(goalModal.goal.id, v); else await goals.insert(v); }} />}
      </Modal>

      <Modal open={!!contribGoal} onClose={() => setContribGoal(null)} title="Registrar aporte" description={contribGoal?.name}>
        {contribGoal && <ContributionForm onClose={() => setContribGoal(null)}
          onSubmit={async (v) => { await contribs.insert({ ...v, goal_id: contribGoal.id }); }} />}
      </Modal>

      <Modal open={!!historyGoal} onClose={() => setHistoryGoal(null)} title="Historial de aportes" description={historyGoal?.name}>
        {historyGoal && (() => {
          const list = contribs.rows.filter((c) => c.goal_id === historyGoal.id);
          return list.length === 0 ? <p className="py-6 text-center text-sm text-muted">Sin aportes todavía.</p> : (
            <ul className="divide-y divide-line">
              {list.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div><div className="text-sm font-medium tabular">{Number(c.amount) < 0 ? "−" : "+"}{money(Math.abs(c.amount))}</div><div className="text-xs text-muted">{dayLabel(c.date)}{c.note ? ` · ${c.note}` : ""}</div></div>
                  <button onClick={async () => { if (confirm("¿Eliminar este aporte?")) { try { await contribs.remove(c.id); } catch (e) { setErr((e as Error).message); } } }}
                    className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative" aria-label="Eliminar aporte"><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          );
        })()}
      </Modal>
    </>
  );
}

function GoalForm({ initial, onClose, onSubmit }: { initial: SavingsGoal | null; onClose: () => void; onSubmit: (v: Partial<SavingsGoal>) => Promise<void> }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [target, setTarget] = useState(initial ? String(Number(initial.target_amount)) : "");
  const [date, setDate] = useState(initial?.target_date ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(target);
    if (!name.trim()) return setError("Ponle un nombre a tu meta.");
    if (!Number.isFinite(n) || n <= 0) return setError("Ingresa un monto objetivo mayor a 0.");
    setSaving(true);
    try { await onSubmit({ name: name.trim(), target_amount: Math.round(n), target_date: date || null }); onClose(); }
    catch (err) { setError((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <Field label="Nombre"><Input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Fondo de emergencia" /></Field>
      <Field label="Monto objetivo (CLP)"><Input type="number" inputMode="numeric" min={1} step={1} required value={target} onChange={(e) => setTarget(e.target.value)} className="tabular" /></Field>
      <Field label="Fecha objetivo" hint="Opcional. Te diremos cuánto ahorrar al mes."><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Guardar</Button></div>
    </form>
  );
}

function ContributionForm({ onClose, onSubmit }: { onClose: () => void; onSubmit: (v: Partial<SavingsContribution>) => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [withdraw, setWithdraw] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return setError("Ingresa un monto mayor a 0.");
    setSaving(true);
    try { await onSubmit({ amount: Math.round(withdraw ? -n : n), date, note: note.trim() }); onClose(); }
    catch (err) { setError((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <div className="inline-flex rounded-[10px] border border-line p-1 text-sm">
        <button type="button" onClick={() => setWithdraw(false)} className={`rounded-lg px-3 py-1 ${!withdraw ? "bg-ink text-white" : "text-ink-2"}`}>Aporte</button>
        <button type="button" onClick={() => setWithdraw(true)} className={`rounded-lg px-3 py-1 ${withdraw ? "bg-ink text-white" : "text-ink-2"}`}>Retiro</button>
      </div>
      <Field label="Monto (CLP)"><Input type="number" inputMode="numeric" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12 text-lg font-semibold tabular" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Nota"><Input maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" /></Field>
      </div>
      <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Registrar</Button></div>
    </form>
  );
}
