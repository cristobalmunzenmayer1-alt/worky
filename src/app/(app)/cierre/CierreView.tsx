"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight, ArrowUpRight, CalendarDays, CircleCheck, Info, Keyboard, ListChecks, Mic, Plus, RotateCcw, Square, Trash2, WandSparkles,
} from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Textarea, cn } from "@/components/ui/primitives";
import { useCollection, translateError } from "@/hooks/useCollection";
import { isIOS, useSpeech } from "@/hooks/useSpeech";
import { createClient } from "@/lib/supabase/client";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, expenseLabel } from "@/lib/categories";
import { fullDateLabel, todayISO } from "@/lib/dates";
import { money } from "@/lib/format";
import { blankDraft, fold, parseDay, type Draft, type ItemType } from "@/lib/voice/parse";
import type { EventKind, Habit } from "@/lib/types";

const DRAFT_KEY = "worky:cierre:texto";
const NEW_HABIT = "__nuevo";

const SECTIONS: { type: ItemType; title: string; icon: typeof Mic; tone: string }[] = [
  { type: "expense", title: "Gastos", icon: ArrowDownRight, tone: "bg-negative-soft text-negative" },
  { type: "income", title: "Ingresos", icon: ArrowUpRight, tone: "bg-positive-soft text-positive" },
  { type: "habit", title: "Hábitos", icon: ListChecks, tone: "bg-accent-soft text-accent" },
  { type: "event", title: "Eventos", icon: CalendarDays, tone: "bg-warning-soft text-warning" },
];
const TYPE_LABEL: Record<ItemType, string> = { expense: "Gasto", income: "Ingreso", habit: "Hábito", event: "Evento" };
const EVENT_KINDS: { value: EventKind; label: string }[] = [
  { value: "recordatorio", label: "Recordatorio" }, { value: "pago", label: "Pago" }, { value: "fecha", label: "Fecha importante" },
];
const EXAMPLES = [
  "Hoy gasté 5 lucas en bencina y 3.500 en un completo",
  "Me pagaron 450 mil del sueldo",
  "Fui al gym y leí antes de dormir",
  "Mañana a las 10 tengo dentista",
  "Recuérdame pagar la luz el 15",
];

type Saved = Record<ItemType, number>;

export function CierreView() {
  const habits = useCollection<Habit>("habits", { column: "created_at", ascending: true });
  const [step, setStep] = useState<"input" | "review" | "done">("input");
  const [text, setText] = useState("");
  const [items, setItems] = useState<Draft[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved>({ expense: 0, income: 0, habit: 0, event: 0 });
  // En iPhone el dictado web de Safari no es confiable: se usa el micrófono del teclado.
  const [ios, setIos] = useState(false);
  const [keyboardMode, setKeyboardMode] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setIos(isIOS()); }, []);
  const today = todayISO();

  // Borrador local: si se recarga la página no se pierde lo dictado.
  useEffect(() => { try { const t = localStorage.getItem(DRAFT_KEY); if (t) setText(t); } catch { /* sin almacenamiento */ } }, []);
  useEffect(() => { try { if (text) localStorage.setItem(DRAFT_KEY, text); else localStorage.removeItem(DRAFT_KEY); } catch { /* sin almacenamiento */ } }, [text]);

  const joinText = (prev: string, t: string) => (prev.trim() ? `${prev.trim()}${/[.!?,]$/.test(prev.trim()) ? "" : ","} ${t}` : t);
  const speech = useSpeech((t) => setText((prev) => joinText(prev, t)));
  // Mientras se habla, el cuadro muestra en vivo lo que se va escuchando.
  const shown = speech.listening && speech.live ? joinText(text, speech.live) : text;

  /** Abre el teclado del celular para dictar con su micrófono (debe llamarse dentro del toque). */
  function startKeyboardDictation() {
    if (speech.listening) speech.stop();
    setKeyboardMode(true);
    const el = textRef.current;
    if (el) {
      el.focus();
      const end = el.value.length;
      try { el.setSelectionRange(end, end); } catch { /* sin selección */ }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  function onMic() {
    if (speech.listening) return speech.stop();
    if (ios || speech.supported === false) return startKeyboardDictation();
    speech.start();
  }

  function organize() {
    const source = shown;
    if (speech.listening) { speech.stop(); setText(source); }
    const r = parseDay(source, { habits: habits.rows.map((h) => ({ id: h.id, name: h.name })), today });
    setItems(r.items);
    setIgnored(r.ignored);
    setErrors({});
    setSaveError(null);
    setStep("review");
  }

  const patch = (id: string, p: Partial<Draft>) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
    setErrors((e) => { if (!e[id]) return e; const n = { ...e }; delete n[id]; return n; });
  };
  const remove = (id: string) => setItems((xs) => xs.filter((x) => x.id !== id));
  const add = (type: ItemType) => setItems((xs) => [...xs, { ...blankDraft(type, today), habitId: type === "habit" ? habits.rows[0]?.id ?? null : null }]);

  const counts = useMemo(() => {
    const c: Saved = { expense: 0, income: 0, habit: 0, event: 0 };
    items.forEach((x) => c[x.type]++);
    return c;
  }, [items]);

  function validate(): boolean {
    const e: Record<string, string> = {};
    for (const x of items) {
      if ((x.type === "expense" || x.type === "income") && !(x.amount && x.amount > 0)) e[x.id] = "Falta el monto.";
      else if (x.type === "event" && !x.description.trim()) e[x.id] = "Escribe un título.";
      else if (x.type === "habit" && !x.habitId && !x.habitName.trim()) e[x.id] = "Elige un hábito o escribe su nombre.";
      if (!x.date) e[x.id] = "Elige una fecha.";
      else if (x.type === "habit" && x.date > today) e[x.id] = "Un hábito no se puede marcar en una fecha futura.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function saveAll() {
    if (!items.length || !validate()) return;
    setSaving(true);
    setSaveError(null);
    const sb = createClient();
    const done: Saved = { ...saved };
    let pending = [...items];
    const commit = (type: ItemType, n: number) => { done[type] += n; pending = pending.filter((x) => x.type !== type); setItems(pending); };
    try {
      const exp = pending.filter((x) => x.type === "expense");
      if (exp.length) {
        const { error } = await sb.from("expenses").insert(exp.map((x) => ({
          amount: Math.round(x.amount!), category: x.expenseCategory, description: x.description.trim() || expenseLabel(x.expenseCategory), date: x.date,
        })));
        if (error) throw new Error(translateError(error.message));
        commit("expense", exp.length);
      }
      const inc = pending.filter((x) => x.type === "income");
      if (inc.length) {
        const { error } = await sb.from("incomes").insert(inc.map((x) => ({
          amount: Math.round(x.amount!), category: x.incomeCategory, description: x.description.trim() || "Ingreso", date: x.date,
        })));
        if (error) throw new Error(translateError(error.message));
        commit("income", inc.length);
      }
      const ev = pending.filter((x) => x.type === "event");
      if (ev.length) {
        const { error } = await sb.from("events").insert(ev.map((x) => ({
          title: x.description.trim().slice(0, 160), kind: x.eventKind, date: x.date, time: x.time || null,
          amount: x.eventKind === "pago" && x.amount && x.amount > 0 ? Math.round(x.amount) : null, notes: x.notes.trim(),
        })));
        if (error) throw new Error(translateError(error.message));
        commit("event", ev.length);
      }
      const hb = pending.filter((x) => x.type === "habit");
      if (hb.length) {
        // Hábitos nuevos: se crean una sola vez (o se reutiliza uno con el mismo nombre).
        const byName = new Map(habits.rows.map((h) => [fold(h.name).trim(), h.id]));
        const logs: { habit_id: string; date: string }[] = [];
        for (const x of hb) {
          let id = x.habitId;
          if (!id) {
            const key = fold(x.habitName).trim();
            id = byName.get(key) ?? null;
            if (!id) {
              const { data, error } = await sb.from("habits").insert({ name: x.habitName.trim().slice(0, 120) }).select("id").single();
              if (error) throw new Error(translateError(error.message));
              id = data.id as string;
              byName.set(key, id);
            }
          }
          if (!logs.some((l) => l.habit_id === id && l.date === x.date)) logs.push({ habit_id: id, date: x.date });
        }
        const { error } = await sb.from("habit_logs").upsert(logs, { onConflict: "habit_id,date", ignoreDuplicates: true });
        if (error) throw new Error(translateError(error.message));
        commit("habit", hb.length);
        void habits.reload();
      }
      setSaved(done);
      setText("");
      setStep("done");
      void sb.rpc("onboarding_mark", { p_key: "close" }); // "Tus primeros pasos"
    } catch (e) {
      setSaved(done);
      const ok = Object.values(done).reduce((a, b) => a + b, 0);
      setSaveError(`${ok ? `Se guardaron ${ok} ítems. ` : ""}No pudimos guardar el resto: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  function restart() {
    setItems([]); setIgnored([]); setErrors({}); setSaveError(null);
    setSaved({ expense: 0, income: 0, habit: 0, event: 0 });
    setText(""); setStep("input");
  }

  return (
    <>
      <PageHeader title="Cierre del día" description="Cuéntale a WORKY qué pasó hoy. Él ordena tus gastos, ingresos, hábitos y eventos." />

      {step === "input" && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col items-center py-4 text-center">
              <button type="button" onClick={onMic}
                aria-label={speech.listening ? "Detener grabación" : ios ? "Dictar con el teclado" : "Empezar a grabar"} aria-pressed={speech.listening}
                className={cn("relative grid size-24 place-items-center rounded-full shadow-lg transition active:scale-95 disabled:opacity-40",
                  speech.listening ? "bg-negative text-white" : "bg-ink text-on-ink hover:scale-[1.03]")}>
                {speech.listening && <span className="absolute inset-0 animate-ping rounded-full bg-negative/40" />}
                {speech.listening ? <Square className="relative size-8 fill-current" /> : <Mic className="relative size-9" />}
              </button>
              <div className="mt-4 text-[17px] font-semibold">
                {speech.listening ? "Te escucho… toca para terminar" : "Toca y cuéntame tu día"}
              </div>
              <p className="mt-1 max-w-md text-sm text-muted">
                Habla normal, como le contarías a un amigo: “gasté 5 lucas en bencina, me pagaron el sueldo y fui al gym”.
              </p>
              {ios && !speech.listening && (
                <button type="button" onClick={speech.start} className="mt-2 text-xs text-muted underline underline-offset-2">
                  ¿Prefieres el micrófono de la página? Probar
                </button>
              )}
            </div>
            {speech.inApp && (
              <div className="mb-3"><Alert tone="warning" title="Abre WORKY en tu navegador">
                Estás dentro de otra app (Instagram, WhatsApp…) y ahí el micrófono no funciona. Toca los tres puntos y elige “Abrir en Chrome” o “Abrir en Safari”.
              </Alert></div>
            )}
            {speech.error && <div className="mb-3"><Alert tone="warning">{speech.error}</Alert></div>}
            {(speech.silent || speech.error) && !keyboardMode && (
              <div className="mb-3"><Alert tone="warning" title={speech.silent ? "No te estoy escuchando" : "Usa el micrófono del teclado"}>
                <span className="block">Puedes dictar con el micrófono 🎤 de tu teclado: funciona siempre y escribe directo en el cuadro.</span>
                <Button size="sm" variant="secondary" className="mt-2" onClick={startKeyboardDictation}><Keyboard className="size-3.5" />Dictar con el teclado</Button>
              </Alert></div>
            )}
            {keyboardMode && (
              <div className="mb-3 rounded-2xl border border-accent/30 bg-accent-soft p-4 text-sm text-ink">
                <div className="flex items-center gap-2 font-semibold"><Keyboard className="size-4 text-accent" />Dicta con tu teclado</div>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-2">
                  <li>Toca el <b className="text-ink">micrófono 🎤</b> del teclado ({ios ? "abajo a la derecha" : "arriba o junto a la barra espaciadora"}).</li>
                  <li>Cuenta tu día: el texto se escribe solo en el cuadro.</li>
                  <li>Cuando termines, toca <b className="text-ink">Ordenar mi día</b>.</li>
                </ol>
                {ios && <p className="mt-2 text-xs text-muted">¿No ves el micrófono? Actívalo en Ajustes → General → Teclado → Activar dictado.</p>}
              </div>
            )}
            <Field label="Lo que dijiste" hint="Puedes corregir, escribir o pegar texto aquí antes de ordenar.">
              <Textarea ref={textRef} value={shown} readOnly={speech.listening} onChange={(e) => setText(e.target.value)} rows={5} maxLength={4000}
                placeholder="Ej: Hoy gasté 12 lucas en el súper, me pagaron 50 mil por un pololo, medité y mañana a las 9 tengo reunión."
                className="text-[15px]" />
            </Field>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {text && <Button variant="ghost" onClick={() => setText("")}>Borrar texto</Button>}
              <Button size="lg" onClick={organize} disabled={!shown.trim()}><WandSparkles className="size-4" />Ordenar mi día</Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Puedes decir cosas como" />
            <ul className="space-y-2 p-5 pt-4">
              {EXAMPLES.map((ex) => (
                <li key={ex}>
                  <button type="button" onClick={() => setText((p) => (p.trim() ? `${p.trim()}, ${ex.charAt(0).toLowerCase()}${ex.slice(1)}` : ex))}
                    className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-ink-2 transition hover:border-ink hover:text-ink">
                    “{ex}”
                  </button>
                </li>
              ))}
            </ul>
            <p className="flex gap-2 px-5 pb-5 text-xs text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Entiendo lucas, gambas, palos, “mañana a las 5”, “el viernes” y tus propios hábitos. Antes de guardar siempre podrás revisar y corregir.
            </p>
          </Card>
        </div>
      )}

      {step === "review" && (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {SECTIONS.map((s) => (
              <Badge key={s.type} tone={counts[s.type] ? "neutral" : "neutral"} className={cn(!counts[s.type] && "opacity-50")}>
                <s.icon className="size-3" />{counts[s.type]} {s.title.toLowerCase()}
              </Badge>
            ))}
            <span className="text-xs text-muted">Revisa y corrige antes de guardar.</span>
          </div>

          {ignored.length > 0 && (
            <div className="mb-5">
              <Alert tone="warning" title="Esto no lo entendí">
                {ignored.map((g) => `“${g}”`).join(" · ")}. Si era algo importante, agrégalo abajo.
              </Alert>
            </div>
          )}
          {saveError && <div className="mb-5"><Alert tone="negative">{saveError}</Alert></div>}

          {items.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-sm text-muted">No encontré gastos, ingresos, hábitos ni eventos en el texto.</p>
              <p className="mt-1 text-sm text-muted">Prueba con algo como “gasté 5 lucas en bencina”, o agrégalos a mano.</p>
            </Card>
          ) : (
            <div className="space-y-6">
              {SECTIONS.filter((s) => counts[s.type] > 0).map((s) => (
                <section key={s.type}>
                  <h2 className="mb-2.5 flex items-center gap-2 text-[15px] font-semibold">
                    <span className={cn("grid size-7 place-items-center rounded-lg", s.tone)}><s.icon className="size-4" /></span>
                    {s.title} <span className="font-normal text-muted">{counts[s.type]}</span>
                  </h2>
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                    {items.filter((x) => x.type === s.type).map((x) => (
                      <ItemCard key={x.id} d={x} habits={habits.rows} error={errors[x.id]} onChange={(p) => patch(x.id, p)} onRemove={() => remove(x.id)} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Agregar:</span>
            {SECTIONS.map((s) => (
              <Button key={s.type} size="sm" variant="secondary" onClick={() => add(s.type)}><Plus className="size-3.5" />{TYPE_LABEL[s.type]}</Button>
            ))}
          </div>

          <div className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button variant="ghost" onClick={() => setStep("input")}><RotateCcw className="size-4" />Volver al texto</Button>
              <Button size="lg" onClick={saveAll} loading={saving} disabled={!items.length}>
                <CircleCheck className="size-4" />Guardar todo ({items.length})
              </Button>
            </div>
          </div>
        </>
      )}

      {step === "done" && (
        <Card className="flex flex-col items-center p-10 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-positive-soft text-positive"><CircleCheck className="size-7" /></div>
          <h2 className="mt-5 text-xl font-semibold">¡Día cerrado!</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted">
            {[
              saved.expense && `${saved.expense} ${saved.expense === 1 ? "gasto" : "gastos"}`,
              saved.income && `${saved.income} ${saved.income === 1 ? "ingreso" : "ingresos"}`,
              saved.habit && `${saved.habit} ${saved.habit === 1 ? "hábito" : "hábitos"}`,
              saved.event && `${saved.event} ${saved.event === 1 ? "evento" : "eventos"}`,
            ].filter(Boolean).join(", ")} guardados en su lugar.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/dashboard"><Button>Ver mi dashboard</Button></Link>
            {saved.event > 0 && <Link href="/calendario"><Button variant="secondary">Ver calendario</Button></Link>}
            {saved.habit > 0 && <Link href="/habitos"><Button variant="secondary">Ver hábitos</Button></Link>}
            <Button variant="ghost" onClick={restart}>Hacer otro cierre</Button>
          </div>
        </Card>
      )}
    </>
  );
}

function ItemCard({ d, habits, error, onChange, onRemove }: {
  d: Draft; habits: Habit[]; error?: string; onChange: (p: Partial<Draft>) => void; onRemove: () => void;
}) {
  const money_ = d.type === "expense" || d.type === "income" || (d.type === "event" && d.eventKind === "pago");
  return (
    <Card className={cn("min-w-0 p-4", error && "ring-1 ring-negative/50")}>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-[112px] shrink-0">
        <Select aria-label="Tipo" className="h-8 py-0 pl-2.5 text-[13px] font-medium" value={d.type}
          onChange={(e) => onChange({ type: e.target.value as ItemType, ...(e.target.value === "habit" && !d.habitId && habits[0] ? { habitId: habits[0].id } : {}) })}>
          {(Object.keys(TYPE_LABEL) as ItemType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </Select>
        </div>
        {d.source && <span className="min-w-0 flex-1 truncate text-xs italic text-faint" title={d.source}>“{d.source}”</span>}
        <button type="button" onClick={onRemove} aria-label="Quitar" className="ml-auto rounded-lg p-1.5 text-muted transition hover:bg-negative-soft hover:text-negative">
          <Trash2 className="size-4" />
        </button>
      </div>

      {d.type === "habit" ? (
        <div className="grid grid-cols-[minmax(0,1fr)_150px] gap-3">
          <Field label="Hábito">
            <Select value={d.habitId ?? NEW_HABIT} onChange={(e) => onChange({ habitId: e.target.value === NEW_HABIT ? null : e.target.value })}>
              {habits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              <option value={NEW_HABIT}>+ Crear hábito nuevo</option>
            </Select>
          </Field>
          <Field label="Fecha"><Input type="date" value={d.date} max={todayISO()} onChange={(e) => onChange({ date: e.target.value })} /></Field>
          {!d.habitId && (
            <Field label="Nombre del hábito nuevo" className="col-span-2">
              <Input value={d.habitName} maxLength={120} onChange={(e) => onChange({ habitName: e.target.value })} placeholder="Ej: Meditar" />
            </Field>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label={d.type === "event" ? "Título" : "Descripción"} className="col-span-2">
            <Input value={d.description} maxLength={160} onChange={(e) => onChange({ description: e.target.value })}
              placeholder={d.type === "event" ? "Ej: Dentista" : d.type === "income" ? "Ej: Sueldo" : "Ej: Bencina"} />
          </Field>
          {d.type === "event" && (
            <>
              <Field label="Tipo de evento">
                <Select value={d.eventKind} onChange={(e) => onChange({ eventKind: e.target.value as EventKind })}>
                  {EVENT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </Select>
              </Field>
              <Field label="Hora" hint="Opcional"><Input type="time" value={d.time ?? ""} onChange={(e) => onChange({ time: e.target.value || null })} /></Field>
            </>
          )}
          {money_ && (
            <Field label="Monto (CLP)" hint={d.amount ? money(d.amount) : d.type === "event" ? "Opcional" : undefined}>
              <Input type="number" inputMode="numeric" min={1} step={1} className="tabular" value={d.amount ?? ""}
                onChange={(e) => onChange({ amount: e.target.value ? Math.max(0, Math.round(Number(e.target.value))) : null })} placeholder="0" />
            </Field>
          )}
          {d.type === "expense" && (
            <Field label="Categoría">
              <Select value={d.expenseCategory} onChange={(e) => onChange({ expenseCategory: e.target.value as Draft["expenseCategory"] })}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </Select>
            </Field>
          )}
          {d.type === "income" && (
            <Field label="Categoría">
              <Select value={d.incomeCategory} onChange={(e) => onChange({ incomeCategory: e.target.value as Draft["incomeCategory"] })}>
                {INCOME_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Fecha" hint={d.type === "event" ? fullDateLabel(d.date || todayISO()) : undefined} className={cn(d.type === "event" && !money_ && "col-span-2")}>
            <Input type="date" value={d.date} onChange={(e) => onChange({ date: e.target.value })} />
          </Field>
          {d.type === "event" && (
            <Field label="Detalles" hint="Opcional" className="col-span-2">
              <Input value={d.notes} maxLength={500} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Ej: llevar exámenes" />
            </Field>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs font-medium text-negative">{error}</p>}
    </Card>
  );
}
