"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ChartPie, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Progress, Select, Skeleton } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useCollection } from "@/hooks/useCollection";
import { budgetStatus } from "@/lib/finance";
import { EXPENSE_CATEGORIES, expenseColor, expenseLabel } from "@/lib/categories";
import { currentMonthKey, monthLabel, monthStart, shiftMonth } from "@/lib/dates";
import { money } from "@/lib/format";
import type { Budget, Expense, ExpenseCategory } from "@/lib/types";

export default function BudgetsPage() {
  const budgets = useCollection<Budget>("budgets", { column: "month" });
  const [month, setMonth] = useState(currentMonthKey());
  const expenses = useCollection<Expense>("expenses", { column: "date" }, {
    apply: (q) => q.gte("date", monthStart(month)).lt("date", monthStart(shiftMonth(month, 1))),
    key: month,
  });
  const [editing, setEditing] = useState<Budget | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const status = useMemo(() => budgetStatus(budgets.rows, expenses.rows, month).sort((a, b) => b.pct - a.pct), [budgets.rows, expenses.rows, month]);
  const totalLimit = status.reduce((a, s) => a + s.limit, 0);
  const totalSpent = status.reduce((a, s) => a + s.spent, 0);
  const used = new Set(status.map((s) => s.budget.category));
  const loading = budgets.loading || expenses.loading;
  const alerts = status.filter((s) => s.level !== "ok");

  async function copyPrevious() {
    const prev = budgets.rows.filter((b) => b.month.slice(0, 7) === shiftMonth(month, -1) && !used.has(b.category));
    if (prev.length === 0) { setErr("El mes anterior no tiene presupuestos para copiar."); return; }
    try {
      setErr(null);
      for (const b of prev) await budgets.insert({ month: monthStart(month), category: b.category, limit_amount: b.limit_amount });
    } catch (e) { setErr((e as Error).message); }
  }

  async function onDelete(b: Budget) {
    if (!confirm(`¿Eliminar el presupuesto de ${expenseLabel(b.category)}?`)) return;
    try { await budgets.remove(b.id); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Presupuestos" description="Define cuánto quieres gastar por categoría cada mes."
        action={<Button onClick={() => setCreating(true)} disabled={used.size >= EXPENSE_CATEGORIES.length}><Plus className="size-4" />Nuevo límite</Button>} />

      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mes anterior"><ChevronLeft className="size-4" /></Button>
          <span className="min-w-40 text-center text-[15px] font-medium">{monthLabel(month)}</span>
          <Button variant="ghost" size="sm" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mes siguiente"><ChevronRight className="size-4" /></Button>
        </div>
        {month !== currentMonthKey() && <Button variant="ghost" size="sm" onClick={() => setMonth(currentMonthKey())}>Hoy</Button>}
      </div>

      {(err || budgets.error) && <div className="mb-4"><Alert tone="negative">{err ?? budgets.error}</Alert></div>}

      {alerts.length > 0 && (
        <div className="mb-6">
          <Alert tone={alerts.some((a) => a.level === "over") ? "negative" : "warning"} title="Atención con tu presupuesto">
            {alerts.map((a) => `${expenseLabel(a.budget.category)} (${Math.round(a.pct)}%)`).join(", ")} {alerts.length === 1 ? "está" : "están"} cerca o por sobre el límite.
          </Alert>
        </div>
      )}

      {loading ? <Skeleton className="h-64 rounded-[14px]" /> : status.length === 0 ? (
        <Card>
          <EmptyState icon={ChartPie} title="Sin presupuesto para este mes"
            description="Crea límites por categoría o copia los del mes anterior."
            action={<div className="flex gap-2"><Button variant="secondary" onClick={copyPrevious}>Copiar mes anterior</Button><Button onClick={() => setCreating(true)}><Plus className="size-4" />Crear límite</Button></div>} />
        </Card>
      ) : (<>
        <Card className="mb-6 p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[13px] text-muted">Gastado de tu presupuesto total</div>
              <div className="mt-1 text-[28px] font-semibold tracking-tight tabular">{money(totalSpent)} <span className="text-base font-normal text-muted">/ {money(totalLimit)}</span></div>
            </div>
            <div className="text-right">
              <div className="text-[13px] text-muted">Disponible</div>
              <div className={`mt-1 text-xl font-semibold tabular ${totalLimit - totalSpent < 0 ? "text-negative" : "text-positive"}`}>{money(totalLimit - totalSpent)}</div>
            </div>
          </div>
          <Progress className="mt-5 h-2" value={(totalSpent / Math.max(1, totalLimit)) * 100}
            tone={totalSpent > totalLimit ? "negative" : totalSpent / Math.max(1, totalLimit) >= 0.8 ? "warning" : "accent"} />
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {status.map((s) => (
            <Card key={s.budget.id} className="group p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="size-2.5 rounded-full" style={{ background: expenseColor(s.budget.category) }} />
                  <span className="font-medium">{expenseLabel(s.budget.category)}</span>
                  {s.level === "over" && <Badge tone="negative"><TriangleAlert className="size-3" />Excedido</Badge>}
                  {s.level === "warn" && <Badge tone="warning">Cerca del límite</Badge>}
                </div>
                <div className="flex gap-1 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                  <button onClick={() => setEditing(s.budget)} className="rounded-lg p-1.5 text-muted hover:bg-black/[0.05]" aria-label="Editar"><Pencil className="size-4" /></button>
                  <button onClick={() => onDelete(s.budget)} className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative" aria-label="Eliminar"><Trash2 className="size-4" /></button>
                </div>
              </div>
              <Progress className="mt-4" value={s.pct} tone={s.level === "over" ? "negative" : s.level === "warn" ? "warning" : "accent"} />
              <div className="mt-3 flex justify-between text-[13px]">
                <span className="text-muted">Gastado <span className="tabular text-ink">{money(s.spent)}</span> de {money(s.limit)}</span>
                <span className={`tabular font-medium ${s.remaining < 0 ? "text-negative" : "text-ink"}`}>{s.remaining < 0 ? `−${money(-s.remaining)}` : `${money(s.remaining)} libre`}</span>
              </div>
            </Card>
          ))}
        </div>
      </>)}

      <Modal open={creating || !!editing} onClose={() => { setCreating(false); setEditing(null); }} title={editing ? "Editar límite" : "Nuevo límite"} description={monthLabel(month)}>
        {(creating || editing) && (
          <BudgetForm key={editing?.id ?? "new"} initial={editing} used={used}
            onClose={() => { setCreating(false); setEditing(null); }}
            onSubmit={async (category, limit) => {
              if (editing) await budgets.update(editing.id, { limit_amount: limit });
              else await budgets.insert({ month: monthStart(month), category, limit_amount: limit });
            }} />
        )}
      </Modal>
    </>
  );
}

function BudgetForm({ initial, used, onClose, onSubmit }: {
  initial: Budget | null; used: Set<string>; onClose: () => void;
  onSubmit: (category: ExpenseCategory, limit: number) => Promise<void>;
}) {
  const options = EXPENSE_CATEGORIES.filter((c) => initial ? c.value === initial.category : !used.has(c.value));
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? options[0]?.value ?? "otros");
  const [limit, setLimit] = useState(initial ? String(Number(initial.limit_amount)) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(limit);
    if (!Number.isFinite(n) || n <= 0) return setError("Ingresa un límite mayor a 0.");
    setSaving(true);
    try { await onSubmit(category, Math.round(n)); onClose(); } catch (err) { setError((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <Field label="Categoría">
        <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} disabled={!!initial}>
          {options.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      </Field>
      <Field label="Límite mensual (CLP)">
        <Input type="number" inputMode="numeric" min={1} step={1} required value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0" className="h-12 text-lg font-semibold tabular" />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={saving}>Guardar</Button>
      </div>
    </form>
  );
}
