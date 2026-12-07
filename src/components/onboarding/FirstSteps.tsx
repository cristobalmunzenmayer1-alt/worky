"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, PartyPopper, Smartphone, X } from "lucide-react";
import { Button, Card, Progress, cn } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { InstallApp } from "@/components/pwa/InstallApp";
import { createClient } from "@/lib/supabase/client";

type Onboarding = { welcome?: string; close?: string; app?: string; hidden?: string };
type StepKey = "gasto" | "presupuesto" | "sueldo" | "meta" | "cierre" | "app";

const STEPS: { key: StepKey; title: string; hint: string; href?: string; cta: string }[] = [
  { key: "gasto", title: "Registra tu primer gasto", hint: "Anota algo que compraste hoy.", href: "/gastos", cta: "Ir a Gastos" },
  { key: "presupuesto", title: "Crea un presupuesto mensual", hint: "Ponle un límite a una categoría, como Alimentación.", href: "/presupuestos", cta: "Ir a Presupuestos" },
  { key: "sueldo", title: "Registra tu sueldo", hint: "Tu ingreso del mes, para saber cuánto te queda.", href: "/ingresos", cta: "Ir a Ingresos" },
  { key: "meta", title: "Crea una meta de ahorro", hint: "Vacaciones, un auto, un fondo de emergencia…", href: "/ahorros", cta: "Ir a Ahorros" },
  { key: "cierre", title: "Haz tu primer Cierre del día", hint: "Cuéntale a WORKY tu día por voz o texto y lo ordena solo.", href: "/cierre", cta: "Ir a Cierre del día" },
  { key: "app", title: "Agrega WORKY a tu pantalla de inicio", hint: "WORKY no se descarga de la App Store: se agrega desde Safari y funciona como una app.", cta: "Ver cómo" },
];

/** ¿El usuario tiene al menos una fila en la tabla? (RLS limita a las suyas) */
async function exists(table: string) {
  const { count } = await createClient().from(table).select("id", { count: "exact", head: true });
  return (count ?? 0) > 0;
}

/** Tarjeta "Tus primeros pasos" del Dashboard: se marca sola a medida que el usuario avanza. */
export function FirstSteps() {
  const [ob, setOb] = useState<Onboarding | null>(null);
  const [done, setDone] = useState<Record<StepKey, boolean> | null>(null);
  const [installOpen, setInstallOpen] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return;
    const { data } = await sb.from("profiles").select("onboarding").eq("id", user.id).maybeSingle();
    const o = (data?.onboarding ?? {}) as Onboarding;
    setOb(o);
    if (o.hidden) return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone && !o.app) void sb.rpc("onboarding_mark", { p_key: "app" });
    const [gasto, presupuesto, sueldo, meta] = await Promise.all([
      exists("expenses"), exists("budgets"), exists("incomes"), exists("savings_goals"),
    ]);
    setDone({ gasto, presupuesto, sueldo, meta, cierre: !!o.close, app: !!o.app || standalone });
  }, []);
  useEffect(() => {
    void load();
    const reload = () => { void load(); };
    const onVisible = () => { if (document.visibilityState === "visible") reload(); };
    window.addEventListener("worky-onboarding", reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.removeEventListener("worky-onboarding", reload); document.removeEventListener("visibilitychange", onVisible); };
  }, [load]);

  async function hide() {
    setOb((o) => ({ ...o, hidden: new Date().toISOString() }));
    await createClient().rpc("onboarding_mark", { p_key: "hidden" });
  }
  async function markApp() {
    setDone((d) => (d ? { ...d, app: true } : d));
    setInstallOpen(false);
    await createClient().rpc("onboarding_mark", { p_key: "app" });
  }

  if (!ob || ob.hidden || !done) return null;
  const count = STEPS.filter((s) => done[s.key]).length;
  const all = count === STEPS.length;

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">{all ? "¡Completaste tus primeros pasos!" : "Tus primeros pasos"}</h2>
          <p className="mt-0.5 text-sm text-muted">{all ? "Ya sabes usar WORKY. Sigue así cada día." : `${count} de ${STEPS.length} listos · Se marcan solos a medida que avanzas.`}</p>
        </div>
        <button type="button" onClick={hide} className="rounded-lg p-1.5 text-muted transition hover:bg-ink/[0.05] hover:text-ink" aria-label="Ocultar primeros pasos" title="Ocultar">
          <X className="size-4" />
        </button>
      </div>
      <div className="px-5"><Progress value={(count / STEPS.length) * 100} tone={all ? "positive" : "accent"} /></div>

      {all ? (
        <div className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
          <PartyPopper className="size-6 text-positive" />
          <p className="flex-1 text-sm text-ink-2">Tienes todo configurado. Puedes ocultar esta tarjeta cuando quieras.</p>
          <Button size="sm" variant="secondary" onClick={hide}>Ocultar</Button>
        </div>
      ) : (
        <ul className="divide-y divide-line p-2 pt-3">
          {STEPS.map((s) => {
            const ok = done[s.key];
            const cta = ok ? null : s.href
              ? <Link href={s.href} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-accent hover:bg-accent-soft">{s.cta}<ArrowRight className="size-3.5" /></Link>
              : <button type="button" onClick={() => setInstallOpen(true)} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-accent hover:bg-accent-soft">{s.cta}<ArrowRight className="size-3.5" /></button>;
            return (
              <li key={s.key} className="flex items-center gap-3 px-3 py-2.5">
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border",
                  ok ? "border-positive bg-positive text-white" : "border-line-strong")}>
                  {ok && <Check className="size-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={cn("text-sm", ok ? "text-muted line-through" : "font-medium text-ink")}>{s.title}</div>
                  {!ok && <div className="text-xs text-muted">{s.hint}</div>}
                </div>
                {cta}
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={installOpen} onClose={() => setInstallOpen(false)} title="Agrega WORKY a tu pantalla de inicio"
        description="WORKY no se descarga de la App Store ni de Google Play: se agrega desde el navegador y queda como una app más.">
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl bg-accent-soft p-3 text-[13px] text-ink-2">
            <Smartphone className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>Se abre en pantalla completa con su propio ícono, sin barra del navegador, y siempre con tus datos al día.</span>
          </div>
          <InstallApp allPlatforms onInstalled={markApp} />
          <div className="flex justify-end border-t border-line pt-4">
            <Button variant="secondary" onClick={markApp}><Check className="size-4" />Ya la agregué</Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
