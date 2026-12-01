"use client";
import { useMemo, useState } from "react";
import { Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Flag, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { Alert, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Textarea, cn } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useCollection } from "@/hooks/useCollection";
import { addDays, currentMonthKey, dayLabel, daysBetween, fullDateLabel, monthLabel, parseISODate, shiftMonth, toISODate, todayISO } from "@/lib/dates";
import { money } from "@/lib/format";
import type { CalendarEvent, EventKind } from "@/lib/types";

const KINDS: { value: EventKind; label: string; icon: typeof Receipt; dot: string }[] = [
  { value: "pago", label: "Pago", icon: Receipt, dot: "bg-negative" },
  { value: "fecha", label: "Fecha importante", icon: Flag, dot: "bg-accent" },
  { value: "recordatorio", label: "Recordatorio", icon: Bell, dot: "bg-warning" },
];
const kindOf = (k: string) => KINDS.find((x) => x.value === k) ?? KINDS[2];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function CalendarPage() {
  const events = useCollection<CalendarEvent>("events", { column: "date", ascending: true });
  const [month, setMonth] = useState(currentMonthKey());
  const [selected, setSelected] = useState(todayISO());
  const [modal, setModal] = useState<{ open: boolean; event: CalendarEvent | null }>({ open: false, event: null });
  const [err, setErr] = useState<string | null>(null);
  const today = todayISO();

  const cells = useMemo(() => {
    const first = parseISODate(`${month}-01`);
    const offset = (first.getDay() + 6) % 7;
    const start = addDays(toISODate(first), -offset);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const e of events.rows) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    for (const list of m.values()) list.sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
    return m;
  }, [events.rows]);

  const dayEvents = byDay.get(selected) ?? [];
  const upcoming = events.rows.filter((e) => !e.done && e.date >= today).slice(0, 8);
  const overdue = events.rows.filter((e) => !e.done && e.date < today && e.kind === "pago");

  async function toggle(e: CalendarEvent) {
    try { await events.update(e.id, { done: !e.done }); } catch (x) { setErr((x as Error).message); }
  }
  async function del(e: CalendarEvent) {
    if (!confirm(`¿Eliminar "${e.title}"?`)) return;
    try { await events.remove(e.id); } catch (x) { setErr((x as Error).message); }
  }

  const EventRow = ({ e, showDate }: { e: CalendarEvent; showDate?: boolean }) => {
    const k = kindOf(e.kind);
    const d = daysBetween(today, e.date);
    return (
      <li className="group flex items-center gap-3 py-2.5">
        <button onClick={() => toggle(e)} aria-label={e.done ? "Marcar pendiente" : "Marcar realizado"}
          className={cn("grid size-5 shrink-0 place-items-center rounded-md border transition", e.done ? "border-positive bg-positive text-white" : "border-line-strong hover:border-ink")}>
          {e.done && <Check className="size-3.5" strokeWidth={3} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className={cn("truncate text-sm font-medium", e.done && "text-muted line-through")}>{e.title}</div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className={cn("size-1.5 shrink-0 rounded-full", k.dot)} />
            <span className="truncate">
              {e.time && <span className="font-medium tabular text-ink-2">{e.time.slice(0, 5)} · </span>}{k.label}
              {showDate && <> · {dayLabel(e.date)} {d >= 0 && <>({d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`})</>}</>}
            </span>
          </div>
        </div>
        {e.amount && <span className="text-sm tabular">{money(e.amount)}</span>}
        <div className="flex sm:opacity-0 sm:transition sm:group-hover:opacity-100">
          <button onClick={() => setModal({ open: true, event: e })} className="rounded-lg p-1.5 text-muted hover:bg-black/[0.05]" aria-label="Editar"><Pencil className="size-3.5" /></button>
          <button onClick={() => del(e)} className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative" aria-label="Eliminar"><Trash2 className="size-3.5" /></button>
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader title="Calendario" description="Pagos, fechas importantes y recordatorios en un solo lugar."
        action={<Button onClick={() => setModal({ open: true, event: null })}><Plus className="size-4" />Nuevo evento</Button>} />

      {(err || events.error) && <div className="mb-4"><Alert tone="negative">{err ?? events.error}</Alert></div>}
      {overdue.length > 0 && <div className="mb-4"><Alert tone="warning" title={`${overdue.length} ${overdue.length === 1 ? "pago vencido" : "pagos vencidos"}`}>{overdue.map((o) => o.title).join(", ")}. Márcalos como realizados cuando los pagues.</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">{monthLabel(month)}</h2>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => { setMonth(currentMonthKey()); setSelected(today); }}>Hoy</Button>
              <Button variant="ghost" size="sm" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mes anterior"><ChevronLeft className="size-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mes siguiente"><ChevronRight className="size-4" /></Button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-faint">
            {WEEKDAYS.map((d) => <div key={d} className="pb-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((iso) => {
              const inMonth = iso.slice(0, 7) === month;
              const evs = byDay.get(iso) ?? [];
              const isSel = iso === selected;
              return (
                <button key={iso} onClick={() => setSelected(iso)} onDoubleClick={() => { setSelected(iso); setModal({ open: true, event: null }); }}
                  className={cn("flex aspect-square flex-col items-center rounded-xl p-1 text-sm transition sm:aspect-[1.15] sm:items-start sm:p-2",
                    isSel ? "bg-ink text-white" : "hover:bg-black/[0.04]", !inMonth && !isSel && "text-faint")}>
                  <span className={cn("grid size-6 place-items-center rounded-full text-[13px] tabular", iso === today && !isSel && "bg-accent text-white")}>{parseISODate(iso).getDate()}</span>
                  <span className="mt-auto flex gap-0.5">
                    {evs.slice(0, 3).map((e) => <span key={e.id} className={cn("size-1.5 rounded-full", isSel ? "bg-white" : kindOf(e.kind).dot, e.done && "opacity-40")} />)}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title={fullDateLabel(selected)} action={<Button size="sm" variant="secondary" onClick={() => setModal({ open: true, event: null })}><Plus className="size-3.5" />Agregar</Button>} />
            <div className="px-5 pb-4 pt-2">
              {dayEvents.length === 0 ? <p className="py-6 text-center text-sm text-muted">Sin eventos este día.</p> : <ul className="divide-y divide-line">{dayEvents.map((e) => <EventRow key={e.id} e={e} />)}</ul>}
            </div>
          </Card>
          <Card>
            <CardHeader title="Próximos vencimientos" />
            <div className="px-5 pb-4 pt-2">
              {upcoming.length === 0 ? <EmptyState icon={CalendarDays} title="Todo al día" description="No tienes eventos pendientes." /> : <ul className="divide-y divide-line">{upcoming.map((e) => <EventRow key={e.id} e={e} showDate />)}</ul>}
            </div>
          </Card>
        </div>
      </div>

      <Modal open={modal.open} onClose={() => setModal({ open: false, event: null })} title={modal.event ? "Editar evento" : "Nuevo evento"}>
        {modal.open && <EventForm key={modal.event?.id ?? selected} initial={modal.event} defaultDate={selected}
          onClose={() => setModal({ open: false, event: null })}
          onSubmit={async (v) => { if (modal.event) await events.update(modal.event.id, v); else await events.insert(v); }} />}
      </Modal>
    </>
  );
}

function EventForm({ initial, defaultDate, onClose, onSubmit }: {
  initial: CalendarEvent | null; defaultDate: string; onClose: () => void; onSubmit: (v: Partial<CalendarEvent>) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [kind, setKind] = useState<EventKind>(initial?.kind ?? "pago");
  const [date, setDate] = useState(initial?.date ?? defaultDate);
  const [time, setTime] = useState(initial?.time?.slice(0, 5) ?? "");
  const [amount, setAmount] = useState(initial?.amount ? String(Number(initial.amount)) : "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Escribe un título.");
    const n = amount ? Number(amount) : null;
    if (n !== null && (!Number.isFinite(n) || n <= 0)) return setError("El monto debe ser mayor a 0.");
    setSaving(true);
    try { await onSubmit({ title: title.trim(), kind, date, time: time || null, amount: n ? Math.round(n) : null, notes: notes.trim() }); onClose(); }
    catch (err) { setError((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <Field label="Título"><Input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Cuenta de la luz" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo"><Select value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select></Field>
        <Field label="Fecha"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <Field label="Hora" hint="Opcional"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      {kind === "pago" && <Field label="Monto (CLP)" hint="Opcional"><Input type="number" inputMode="numeric" min={1} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="tabular" /></Field>}
      <Field label="Notas"><Textarea maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" /></Field>
      <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Guardar</Button></div>
    </form>
  );
}
