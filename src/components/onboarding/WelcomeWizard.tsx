"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, PiggyBank, Sparkles, Target, Wallet } from "lucide-react";
import { Alert, Button, Field, Input, cn } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { loadDemoData } from "@/lib/demo";
import { todayISO } from "@/lib/dates";
import { money } from "@/lib/format";

type Focus = "gastos" | "ahorro" | "habitos";
const FOCUS: { value: Focus; label: string; icon: typeof Wallet }[] = [
  { value: "gastos", label: "Controlar mis gastos", icon: Wallet },
  { value: "ahorro", label: "Ahorrar para algo", icon: PiggyBank },
  { value: "habitos", label: "Hábitos y tareas", icon: Target },
];

const onlyDigits = (v: string) => v.replace(/\D/g, "").slice(0, 12);

/** Bienvenida guiada: aparece una sola vez, al primer ingreso. */
export function WelcomeWizard({ userName }: { userName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState(0);
  const [salary, setSalary] = useState("");
  const [focus, setFocus] = useState<Focus[]>([]);
  const [goalName, setGoalName] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string[]>([]);
  const first = userName.trim().split(/\s+/)[0];
  const wantsSaving = focus.includes("ahorro");
  const total = wantsSaving ? 4 : 3;

  async function finish() {
    await createClient().rpc("onboarding_mark", { p_key: "welcome" });
    setOpen(false);
    window.dispatchEvent(new Event("worky-onboarding")); // actualiza "Tus primeros pasos"
    router.refresh();
  }

  async function saveSalary() {
    setError(null);
    const n = Number(salary);
    if (salary && n > 0) {
      setBusy(true);
      const { error } = await createClient().from("incomes").insert({ amount: n, category: "sueldo", description: "Sueldo", date: todayISO() });
      setBusy(false);
      if (error) { setError("No pudimos guardar tu sueldo. Puedes agregarlo después en Ingresos."); return; }
      setCreated((c) => [...c, `Sueldo de ${money(n)} registrado en Ingresos`]);
    }
    setStep(wantsSaving ? 2 : 3);
  }

  async function saveGoal() {
    setError(null);
    const n = Number(goalAmount);
    if (goalName.trim() && n > 0) {
      setBusy(true);
      const { error } = await createClient().from("savings_goals").insert({ name: goalName.trim().slice(0, 120), target_amount: n });
      setBusy(false);
      if (error) { setError("No pudimos crear la meta. Puedes crearla después en Ahorros."); return; }
      setCreated((c) => [...c, `Meta "${goalName.trim()}" de ${money(n)} creada en Ahorros`]);
    }
    setStep(3);
  }

  async function demo() {
    setBusy(true); setError(null);
    try { await loadDemoData(); await finish(); }
    catch { setError("No pudimos cargar el ejemplo. Inténtalo de nuevo."); }
    finally { setBusy(false); }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-scrim p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="w-full max-w-md rounded-[18px] border border-line bg-surface p-6 shadow-lift animate-pop">
        {step > 0 && (
          <div className="mb-5 flex gap-1.5" aria-label={`Paso ${Math.min(step, total - 1)} de ${total - 1}`}>
            {Array.from({ length: total - 1 }).map((_, i) => (
              <span key={i} className={cn("h-1 flex-1 rounded-full", i < (step === 3 ? total - 1 : step) ? "bg-ink" : "bg-track")} />
            ))}
          </div>
        )}
        {error && <div className="mb-4"><Alert tone="negative">{error}</Alert></div>}

        {step === 0 && (
          <>
            <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent"><Sparkles className="size-5" /></span>
            <h2 id="welcome-title" className="mt-4 text-xl font-semibold tracking-tight">¡Hola{first ? `, ${first}` : ""}! Bienvenido a WORKY</h2>
            <p className="mt-2 text-sm text-ink-2">Te dejamos tu cuenta lista en 1 minuto con 2 preguntas rápidas. Después te mostramos tus primeros pasos.</p>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={() => setStep(1)}>Empezar</Button>
              <Button variant="ghost" onClick={finish}>Omitir por ahora</Button>
            </div>
            <button type="button" onClick={demo} disabled={busy} className="mt-3 w-full text-center text-xs text-muted underline hover:text-ink disabled:opacity-50">
              Prefiero ver la app con datos de ejemplo
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <h2 id="welcome-title" className="text-lg font-semibold">¿Cuánto ganas al mes, aproximadamente?</h2>
            <p className="mt-1 text-sm text-muted">Es opcional. Lo registramos como tu sueldo de este mes para calcular cuánto te queda.</p>
            <Field label="Sueldo líquido mensual (CLP)" className="mt-4">
              <Input inputMode="numeric" placeholder="Ej: 850000" value={salary} onChange={(e) => setSalary(onlyDigits(e.target.value))} className="tabular" />
            </Field>
            {Number(salary) > 0 && <p className="mt-1 text-xs text-muted">{money(Number(salary))}</p>}
            <p className="mt-5 text-sm font-medium">¿En qué quieres ordenarte primero?</p>
            <div className="mt-2 grid gap-2">
              {FOCUS.map(({ value, label, icon: Icon }) => {
                const on = focus.includes(value);
                return (
                  <button key={value} type="button" aria-pressed={on}
                    onClick={() => setFocus((f) => (on ? f.filter((x) => x !== value) : [...f, value]))}
                    className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition",
                      on ? "border-ink bg-ink/[0.04] font-medium" : "border-line hover:border-line-strong")}>
                    <Icon className="size-4 text-muted" />{label}
                    {on && <Check className="ml-auto size-4" />}
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex justify-between gap-2">
              <Button variant="ghost" onClick={() => setStep(0)}>Atrás</Button>
              <Button loading={busy} onClick={saveSalary}>Continuar</Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 id="welcome-title" className="text-lg font-semibold">¿Para qué quieres ahorrar?</h2>
            <p className="mt-1 text-sm text-muted">Creamos tu meta y podrás ir sumando aportes.</p>
            <Field label="Meta" className="mt-4">
              <Input placeholder="Ej: Vacaciones" maxLength={120} value={goalName} onChange={(e) => setGoalName(e.target.value)} />
            </Field>
            <Field label="¿Cuánto necesitas? (CLP)" className="mt-3">
              <Input inputMode="numeric" placeholder="Ej: 500000" value={goalAmount} onChange={(e) => setGoalAmount(onlyDigits(e.target.value))} className="tabular" />
            </Field>
            {Number(goalAmount) > 0 && <p className="mt-1 text-xs text-muted">{money(Number(goalAmount))}</p>}
            <div className="mt-6 flex justify-between gap-2">
              <Button variant="ghost" onClick={() => setStep(3)}>Saltar</Button>
              <Button loading={busy} onClick={saveGoal}>Crear meta</Button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <span className="grid size-11 place-items-center rounded-full bg-positive-soft text-positive"><Check className="size-5" /></span>
            <h2 id="welcome-title" className="mt-4 text-xl font-semibold tracking-tight">¡Todo listo!</h2>
            {created.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-sm text-ink-2">
                {created.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-positive" />{c}</li>)}
              </ul>
            )}
            <p className="mt-3 text-sm text-ink-2">En tu Dashboard verás <b>Tus primeros pasos</b>: una lista corta para sacarle todo el partido a WORKY.</p>
            <Button className="mt-6 w-full" onClick={finish}>Ir a mi Dashboard</Button>
          </>
        )}
      </div>
    </div>
  );
}
