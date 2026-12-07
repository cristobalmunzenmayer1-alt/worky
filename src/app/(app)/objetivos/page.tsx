"use client";
import { useState } from "react";
import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Progress, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useCollection } from "@/hooks/useCollection";
import { daysBetween, fullDateLabel, todayISO } from "@/lib/dates";
import type { Goal, GoalStatus } from "@/lib/types";

const COLUMNS: { status: GoalStatus; label: string; tone: "neutral" | "accent" | "positive" }[] = [
  { status: "pendiente", label: "Pendientes", tone: "neutral" },
  { status: "en_progreso", label: "En progreso", tone: "accent" },
  { status: "completado", label: "Completados", tone: "positive" },
];

export default function GoalsPage() {
  const goals = useCollection<Goal>("goals");
  const [modal, setModal] = useState<{ open: boolean; goal: Goal | null }>({ open: false, goal: null });
  const [err, setErr] = useState<string | null>(null);

  async function setProgress(g: Goal, progress: number) {
    const status: GoalStatus = progress >= 100 ? "completado" : progress > 0 ? "en_progreso" : "pendiente";
    try { await goals.update(g.id, { progress, status }); } catch (e) { setErr((e as Error).message); }
  }
  async function setStatus(g: Goal, status: GoalStatus) {
    const progress = status === "completado" ? 100 : status === "pendiente" ? 0 : Math.min(Math.max(g.progress, 10), 90);
    try { await goals.update(g.id, { status, progress }); } catch (e) { setErr((e as Error).message); }
  }
  async function del(g: Goal) {
    if (!confirm(`¿Eliminar "${g.title}"?`)) return;
    try { await goals.remove(g.id); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Objetivos" description="Metas personales con fecha, progreso y estado."
        action={<Button onClick={() => setModal({ open: true, goal: null })}><Plus className="size-4" />Nuevo objetivo</Button>} />
      {(err || goals.error) && <div className="mb-4"><Alert tone="negative">{err ?? goals.error}</Alert></div>}

      {goals.loading ? <Skeleton className="h-64 rounded-[14px]" /> : goals.rows.length === 0 ? (
        <Card><EmptyState icon={Target} title="Define tu primer objetivo" description="Aprender un idioma, correr 10K, ordenar tu casa… Lo que quieras lograr."
          action={<Button onClick={() => setModal({ open: true, goal: null })}><Plus className="size-4" />Crear objetivo</Button>} /></Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = goals.rows.filter((g) => g.status === col.status);
            return (
              <section key={col.status}>
                <div className="mb-3 flex items-center gap-2 px-1">
                  <h2 className="text-sm font-medium">{col.label}</h2>
                  <Badge tone={col.tone}>{items.length}</Badge>
                </div>
                <div className="space-y-3">
                  {items.length === 0 && <div className="rounded-[14px] border border-dashed border-line-strong px-4 py-8 text-center text-sm text-faint">Sin objetivos</div>}
                  {items.map((g) => {
                    const d = g.target_date ? daysBetween(todayISO(), g.target_date) : null;
                    return (
                      <Card key={g.id} className="group p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold">{g.title}</h3>
                          <div className="flex shrink-0 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                            <button onClick={() => setModal({ open: true, goal: g })} className="rounded-lg p-1.5 text-muted hover:bg-ink/[0.05]" aria-label="Editar"><Pencil className="size-3.5" /></button>
                            <button onClick={() => del(g)} className="rounded-lg p-1.5 text-muted hover:bg-negative-soft hover:text-negative" aria-label="Eliminar"><Trash2 className="size-3.5" /></button>
                          </div>
                        </div>
                        {g.description && <p className="mt-1 line-clamp-3 text-[13px] text-muted">{g.description}</p>}
                        {g.target_date && (
                          <p className={`mt-2 text-xs ${d !== null && d < 0 && g.status !== "completado" ? "text-negative" : "text-muted"}`}>
                            {fullDateLabel(g.target_date)}{g.status !== "completado" && d !== null ? (d < 0 ? " · vencido" : ` · ${d} días`) : ""}
                          </p>
                        )}
                        <div className="mt-3 flex items-center gap-3">
                          <Progress value={g.progress} tone={g.status === "completado" ? "positive" : "accent"} />
                          <span className="w-9 text-right text-xs tabular text-muted">{g.progress}%</span>
                        </div>
                        <ProgressSlider key={`${g.id}-${g.progress}`} value={g.progress} onCommit={(v) => setProgress(g, v)} />
                        <Select className="mt-2 h-8 text-xs" value={g.status} onChange={(e) => setStatus(g, e.target.value as GoalStatus)} aria-label="Estado">
                          {COLUMNS.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}
                        </Select>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Modal open={modal.open} onClose={() => setModal({ open: false, goal: null })} title={modal.goal ? "Editar objetivo" : "Nuevo objetivo"}>
        {modal.open && <GoalForm key={modal.goal?.id ?? "new"} initial={modal.goal} onClose={() => setModal({ open: false, goal: null })}
          onSubmit={async (v) => { if (modal.goal) await goals.update(modal.goal.id, v); else await goals.insert(v); }} />}
      </Modal>
    </>
  );
}

function GoalForm({ initial, onClose, onSubmit }: { initial: Goal | null; onClose: () => void; onSubmit: (v: Partial<Goal>) => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.target_date ?? "");
  const [status, setStatus] = useState<GoalStatus>(initial?.status ?? "pendiente");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Escribe un título.");
    setSaving(true);
    const progress = status === "completado" ? 100 : status === "pendiente" ? 0 : initial?.progress || 10;
    try { await onSubmit({ title: title.trim(), description: description.trim(), target_date: date || null, status, progress }); onClose(); }
    catch (err) { setError((err as Error).message); setSaving(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <Field label="Título"><Input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Correr una media maratón" /></Field>
      <Field label="Descripción"><Textarea maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="¿Por qué es importante? ¿Cómo lo lograrás?" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha objetivo"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Estado"><Select value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)}>{COLUMNS.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}</Select></Field>
      </div>
      <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Guardar</Button></div>
    </form>
  );
}

/** Slider que solo guarda al soltar, para no enviar una petición por cada paso. */
function ProgressSlider({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value);
  const commit = () => { if (v !== value) onCommit(v); };
  return (
    <input type="range" min={0} max={100} step={5} value={v} aria-label="Progreso"
      onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}
      className="mt-2 w-full accent-[var(--color-ink)]" />
  );
}
