"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, FileUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useCollection } from "@/hooks/useCollection";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, expenseColor } from "@/lib/categories";
import { currentMonthKey, dayLabel, monthKey, monthLabel, monthStart, shiftMonth, todayISO } from "@/lib/dates";
import { money } from "@/lib/format";

type Kind = "expense" | "income";
interface Tx { id: string; amount: number; category: string; description: string; date: string; created_at: string }

const CONFIG = {
  expense: {
    table: "expenses", title: "Gastos", singular: "gasto", icon: ArrowDownRight,
    description: "Registra y revisa en qué se va tu dinero.",
    categories: EXPENSE_CATEGORIES.map(({ value, label }) => ({ value, label })),
  },
  income: {
    table: "incomes", title: "Ingresos", singular: "ingreso", icon: ArrowUpRight,
    description: "Lleva el control de todo lo que recibes.",
    categories: INCOME_CATEGORIES,
  },
} as const;

type Period = "mes" | "mes_anterior" | "3m" | "año" | "todo";
const PERIODS: { value: Period; label: string }[] = [
  { value: "mes", label: "Este mes" },
  { value: "mes_anterior", label: "Mes anterior" },
  { value: "3m", label: "Últimos 3 meses" },
  { value: "año", label: "Este año" },
  { value: "todo", label: "Todo" },
];

/** Rango de fechas que se pide a la base de datos para cada período. */
function periodRange(period: Period): { from?: string; to?: string } {
  const cur = currentMonthKey();
  switch (period) {
    case "mes": return { from: monthStart(cur) };
    case "mes_anterior": return { from: monthStart(shiftMonth(cur, -1)), to: monthStart(cur) };
    case "3m": return { from: monthStart(shiftMonth(cur, -2)) };
    case "año": return { from: `${cur.slice(0, 4)}-01-01` };
    default: return {};
  }
}

function inPeriod(date: string, period: Period) {
  const cur = currentMonthKey();
  const k = monthKey(date);
  switch (period) {
    case "mes": return k === cur;
    case "mes_anterior": return k === shiftMonth(cur, -1);
    case "3m": return k >= shiftMonth(cur, -2) && k <= cur;
    case "año": return k.slice(0, 4) === cur.slice(0, 4);
    default: return true;
  }
}

export function TransactionsView({ kind }: { kind: Kind }) {
  const cfg = CONFIG[kind];
  const [period, setPeriod] = useState<Period>("mes");
  const range = periodRange(period);
  const { rows, loading, error, insert, update, remove } = useCollection<Tx>(cfg.table, { column: "date" }, {
    apply: (q) => { let x = q; if (range.from) x = x.gte("date", range.from); if (range.to) x = x.lt("date", range.to); return x; },
    key: period,
  });
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Tx | null>(null);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => rows.filter((r) =>
    inPeriod(r.date, period) &&
    (!category || r.category === category) &&
    (!query || r.description.toLowerCase().includes(query.toLowerCase()))), [rows, period, category, query]);

  const total = filtered.reduce((a, r) => a + Number(r.amount), 0);
  const labelOf = (v: string) => cfg.categories.find((c) => c.value === v)?.label ?? v;

  const grouped = useMemo(() => {
    const map = new Map<string, Tx[]>();
    for (const r of filtered) {
      const k = monthKey(r.date);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.entries()];
  }, [filtered]);

  async function onDelete(r: Tx) {
    if (!confirm(`¿Eliminar este ${cfg.singular} de ${money(r.amount)}?`)) return;
    try { setActionError(null); await remove(r.id); } catch (e) { setActionError((e as Error).message); }
  }

  return (
    <>
      <PageHeader title={cfg.title} description={cfg.description}
        action={<div className="flex gap-2"><Link href="/importar"><Button variant="secondary"><FileUp className="size-4" /><span className="hidden sm:inline">Importar cartola</span><span className="sm:hidden">Importar</span></Button></Link><Button onClick={() => setCreating(true)}><Plus className="size-4" />Nuevo {cfg.singular}</Button></div>} />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input className="pl-9" placeholder="Buscar por descripción" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar" />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filtrar por categoría">
            <option value="">Todas las categorías</option>
            {cfg.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
          <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Filtrar por período">
            {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4 text-sm">
          <span className="text-muted">{filtered.length} {filtered.length === 1 ? "registro" : "registros"}</span>
          <span className="text-muted">Total <span className={`ml-1 text-base font-semibold tabular ${kind === "expense" ? "text-ink" : "text-positive"}`}>{money(total)}</span></span>
        </div>
      </Card>

      {(error || actionError) && <div className="mb-4"><Alert tone="negative">{error ?? actionError}</Alert></div>}

      {loading ? (
        <Card className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={cfg.icon}
            title={rows.length === 0 && !category && !query ? `Sin ${cfg.title.toLowerCase()} en este período` : "Sin resultados"}
            description={rows.length === 0 && !category && !query ? `Registra un ${cfg.singular} o elige otro período.` : "Prueba con otro período o categoría."}
            action={rows.length === 0 && !category && !query ? <Button onClick={() => setCreating(true)}><Plus className="size-4" />Registrar {cfg.singular}</Button> : undefined} />
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map(([month, items]) => (
            <section key={month}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-[13px] font-medium text-muted">{monthLabel(month)}</h2>
                <span className="text-[13px] tabular text-muted">{money(items.reduce((a, r) => a + Number(r.amount), 0))}</span>
              </div>
              <Card className="divide-y divide-line">
                {items.map((r) => (
                  <div key={r.id} className="group flex items-center gap-4 px-5 py-3.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: kind === "expense" ? expenseColor(r.category) : "var(--color-positive)" }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-ink">{r.description || labelOf(r.category)}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        <span>{dayLabel(r.date)}</span><span>·</span><Badge>{labelOf(r.category)}</Badge>
                      </div>
                    </div>
                    <div className={`text-sm font-semibold tabular ${kind === "income" ? "text-positive" : "text-ink"}`}>
                      {kind === "income" ? "+" : "−"}{money(r.amount)}
                    </div>
                    <div className="flex gap-1 sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <button onClick={() => setEditing(r)} className="rounded-lg p-2 text-muted hover:bg-black/[0.05] hover:text-ink" aria-label="Editar"><Pencil className="size-4" /></button>
                      <button onClick={() => onDelete(r)} className="rounded-lg p-2 text-muted hover:bg-negative-soft hover:text-negative" aria-label="Eliminar"><Trash2 className="size-4" /></button>
                    </div>
                  </div>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}

      <TxModal open={creating || !!editing} initial={editing} kind={kind}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSubmit={async (v) => { if (editing) await update(editing.id, v); else await insert(v); }} />
    </>
  );
}

function TxModal({ open, initial, kind, onClose, onSubmit }: {
  open: boolean; initial: Tx | null; kind: Kind; onClose: () => void;
  onSubmit: (v: Partial<Tx>) => Promise<void>;
}) {
  const cfg = CONFIG[kind];
  return (
    <Modal open={open} onClose={onClose} title={initial ? `Editar ${cfg.singular}` : `Nuevo ${cfg.singular}`}>
      {open && <TxForm key={initial?.id ?? "new"} initial={initial} kind={kind} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

function TxForm({ initial, kind, onClose, onSubmit }: {
  initial: Tx | null; kind: Kind; onClose: () => void; onSubmit: (v: Partial<Tx>) => Promise<void>;
}) {
  const cfg = CONFIG[kind];
  const [amount, setAmount] = useState(initial ? String(Number(initial.amount)) : "");
  const [category, setCategory] = useState<string>(initial?.category ?? cfg.categories[0].value);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return setError("Ingresa un monto mayor a 0.");
    if (!date) return setError("Selecciona una fecha.");
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ amount: Math.round(n), category, description: description.trim(), date });
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <Field label="Monto (CLP)">
        <Input inputMode="numeric" type="number" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="text-lg font-semibold tabular h-12" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoría">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {cfg.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </Field>
        <Field label="Fecha">
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <Field label="Descripción">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={kind === "expense" ? "Ej: supermercado de la semana" : "Ej: sueldo de noviembre"} />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={saving}>{initial ? "Guardar cambios" : "Registrar"}</Button>
      </div>
    </form>
  );
}
