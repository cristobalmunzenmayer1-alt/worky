import Link from "next/link";
import {
  ArrowDownRight, ArrowRight, CalendarDays, ChartColumn, Check, ChartPie, ListChecks, PiggyBank, ShieldCheck, Sparkles, Target,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

const FEATURES = [
  { icon: ArrowDownRight, title: "Gastos e ingresos", text: "Registra cada movimiento en segundos, con categorías, fechas y filtros por período." },
  { icon: ChartPie, title: "Presupuestos", text: "Define límites por categoría y recibe alertas visuales antes de pasarte." },
  { icon: PiggyBank, title: "Ahorros", text: "Crea metas, registra aportes y mira cómo avanza tu progreso mes a mes." },
  { icon: CalendarDays, title: "Calendario", text: "Pagos, vencimientos y fechas importantes en una vista mensual clara." },
  { icon: Target, title: "Objetivos", text: "Organiza tus metas personales por estado, con fecha y avance." },
  { icon: ListChecks, title: "Hábitos y tareas", text: "Construye rutinas, marca pendientes y revisa tu progreso semanal." },
  { icon: ChartColumn, title: "Estadísticas", text: "Evolución mensual, gastos por categoría y comparación entre meses." },
  { icon: Sparkles, title: "WORKY AI", text: "Pregunta en lenguaje natural y recibe respuestas basadas en tus datos reales." },
];

const INCLUDED = [
  "Todos los módulos, sin límites",
  "WORKY AI incluido",
  "Tus datos privados y protegidos",
  "Funciona en computador, tablet y celular",
  "Cancela cuando quieras",
];

const FAQ = [
  { q: "¿Hay un período de prueba?", a: "Sí. Al crear tu cuenta tienes unos días de prueba gratuita con todas las funciones. Después, WORKY PRO cuesta $9.999 CLP al mes." },
  { q: "¿Cómo se paga?", a: "La suscripción se paga mensualmente a través de Mercado Pago. WORKY nunca ve ni almacena los datos de tu tarjeta." },
  { q: "¿Mis datos están seguros?", a: "Cada cuenta está aislada a nivel de base de datos: nadie más puede ver ni modificar tu información." },
  { q: "¿WORKY AI inventa información?", a: "No. WORKY AI responde solo con los registros que tú ingresaste. Si algo no está registrado, te lo dice." },
];

export default async function Landing() {
  let loggedIn = false;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    loggedIn = Boolean((await supabase.auth.getUser()).data.user);
  }

  return (
    <div className="bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-ink-2 md:flex">
            <a href="#funciones" className="hover:text-ink">Funciones</a>
            <a href="#ai" className="hover:text-ink">WORKY AI</a>
            <a href="#precio" className="hover:text-ink">Precio</a>
            <a href="#faq" className="hover:text-ink">Preguntas</a>
          </nav>
          <div className="flex items-center gap-2">
            {loggedIn ? (
              <Link href="/dashboard" className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-ink px-4 text-sm font-medium text-white shadow-soft hover:bg-ink/90">Ir a mi panel <ArrowRight className="size-4" /></Link>
            ) : (<>
              <Link href="/login" className="hidden h-9 items-center rounded-[10px] px-3 text-sm font-medium text-ink-2 hover:bg-black/[0.04] sm:inline-flex">Iniciar sesión</Link>
              <Link href="/registro" className="inline-flex h-9 items-center rounded-[10px] bg-ink px-4 text-sm font-medium text-white shadow-soft hover:bg-ink/90">Crear cuenta</Link>
            </>)}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-20 sm:px-8 sm:pt-28">
          <div className="mx-auto max-w-3xl text-center animate-fade-in">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2 shadow-soft">
              <Sparkles className="size-3.5 text-accent" /> Ahora con WORKY AI
            </span>
            <h1 className="mt-6 text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[64px]">
              Tu vida, tus finanzas,<br className="hidden sm:block" /> <span className="text-muted">todo en orden.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
              WORKY reúne tus gastos, ingresos, presupuestos, ahorros, objetivos, hábitos y tareas en un solo lugar. Simple, claro y hecho para Chile.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href={loggedIn ? "/dashboard" : "/registro"} className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-6 text-[15px] font-medium text-white shadow-lift transition hover:bg-ink/90 active:scale-[0.98]">
                {loggedIn ? "Ir a mi panel" : "Empieza gratis"} <ArrowRight className="size-4" />
              </Link>
              <a href="#precio" className="inline-flex h-12 items-center rounded-xl border border-line-strong bg-surface px-6 text-[15px] font-medium text-ink shadow-soft transition hover:bg-canvas">
                Ver precio · $9.999/mes
              </a>
            </div>
          </div>

          {/* Vista previa ilustrativa del producto */}
          <div className="relative mx-auto mt-16 max-w-5xl animate-fade-in" aria-hidden="true">
            <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 rounded-[40px] bg-gradient-to-b from-accent/[0.07] to-transparent blur-2xl" />
            <div className="overflow-hidden rounded-[20px] border border-line bg-surface shadow-lift">
              <div className="flex items-center gap-1.5 border-b border-line px-4 py-3">
                <span className="size-2.5 rounded-full bg-black/10" /><span className="size-2.5 rounded-full bg-black/10" /><span className="size-2.5 rounded-full bg-black/10" />
                <span className="ml-3 text-xs text-faint">Vista de ejemplo</span>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-4 sm:p-7">
                {[["Saldo disponible", "$842.300"], ["Ingresos del mes", "$1.330.000"], ["Gastos del mes", "$487.700"], ["Ahorrado", "$450.000"]].map(([l, v]) => (
                  <div key={l} className="rounded-xl border border-line p-4">
                    <div className="text-[11px] text-muted">{l}</div>
                    <div className="mt-2 text-lg font-semibold tabular">{v}</div>
                  </div>
                ))}
                <div className="rounded-xl border border-line p-4 sm:col-span-3">
                  <div className="text-[11px] text-muted">Ingresos y gastos</div>
                  <div className="mt-4 flex h-32 items-end gap-3">
                    {[[70, 40], [72, 52], [68, 35], [75, 46], [80, 38], [78, 44]].map(([a, b], i) => (
                      <div key={i} className="flex h-full flex-1 items-end justify-center gap-1">
                        <div className="w-full max-w-4 rounded-t-md bg-positive" style={{ height: `${a}%` }} />
                        <div className="w-full max-w-4 rounded-t-md bg-ink" style={{ height: `${b}%` }} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-3 rounded-xl border border-line p-4">
                  <div className="text-[11px] text-muted">Presupuestos</div>
                  {[["Alimentación", 72, "bg-accent"], ["Transporte", 88, "bg-warning"], ["Ocio", 40, "bg-accent"]].map(([l, p, c]) => (
                    <div key={l as string}>
                      <div className="mb-1 text-[11px]">{l}</div>
                      <div className="h-1.5 rounded-full bg-black/[0.06]"><div className={`h-full rounded-full ${c}`} style={{ width: `${p}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Funciones */}
        <section id="funciones" className="border-t border-line bg-surface py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-[32px] font-semibold tracking-[-0.025em] sm:text-[40px]">Todo lo que necesitas. Nada que sobre.</h2>
              <p className="mt-4 text-[17px] text-ink-2">Ocho módulos que trabajan juntos: lo que registras en uno se refleja automáticamente en tu dashboard y tus estadísticas.</p>
            </div>
            <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="bg-surface p-6 transition hover:bg-canvas">
                  <Icon className="size-5 text-ink" strokeWidth={1.75} />
                  <h3 className="mt-5 text-[15px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* AI */}
        <section id="ai" className="py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-medium text-accent"><Sparkles className="size-4" />WORKY AI</span>
              <h2 className="mt-3 text-[32px] font-semibold tracking-[-0.025em] sm:text-[40px]">Pregunta. Entiende. Decide mejor.</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
                WORKY AI analiza tus registros reales para explicarte en qué gastas más, cómo va tu presupuesto y cuánto necesitas ahorrar para tus metas. Nunca inventa datos.
              </p>
              <ul className="mt-6 space-y-2.5 text-[15px]">
                {["¿En qué gasté más este mes?", "¿Cuánto puedo gastar todavía?", "¿Cómo se compara este mes con el anterior?"].map((q) => (
                  <li key={q} className="flex items-center gap-2.5 text-ink-2"><Check className="size-4 text-positive" />{q}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-[20px] border border-line bg-surface p-6 shadow-lift" aria-hidden="true">
              <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-white">¿En qué gasté más este mes?</div>
              <div className="mt-4 flex gap-3">
                <div className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink text-white"><Sparkles className="size-3.5" /></div>
                <div className="text-sm leading-relaxed text-ink-2">
                  Tu mayor gasto fue <b className="text-ink">Alimentación</b>, que representa el 38% de tus gastos del mes. Te quedan <b className="text-ink">$42.000</b> de tu presupuesto en esa categoría…
                  <div className="mt-2 text-[11px] text-faint">Ejemplo ilustrativo</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Precio */}
        <section id="precio" className="border-y border-line bg-surface py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="mx-auto max-w-xl text-center">
              <h2 className="text-[32px] font-semibold tracking-[-0.025em] sm:text-[40px]">Un plan. Todo incluido.</h2>
              <p className="mt-4 text-[17px] text-ink-2">Sin niveles ni letra chica.</p>
            </div>
            <div className="mx-auto mt-12 max-w-md rounded-[22px] border border-line bg-surface p-8 shadow-lift">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold tracking-[0.14em]">WORKY PRO</span>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">Prueba gratuita</span>
              </div>
              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="text-[52px] font-semibold tracking-tight tabular">$9.999</span>
                <span className="text-muted">CLP / mes</span>
              </div>
              <ul className="mt-6 space-y-3">
                {INCLUDED.map((f) => <li key={f} className="flex items-center gap-2.5 text-[15px]"><Check className="size-4 text-positive" />{f}</li>)}
              </ul>
              <Link href={loggedIn ? "/suscripcion" : "/registro"} className="mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-medium text-white shadow-soft transition hover:bg-ink/90">
                {loggedIn ? "Suscribirme" : "Crear cuenta y suscribirme"} <ArrowRight className="size-4" />
              </Link>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-3.5" />Pago seguro con Mercado Pago</p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-8">
            <h2 className="text-center text-[32px] font-semibold tracking-[-0.025em]">Preguntas frecuentes</h2>
            <div className="mt-10 divide-y divide-line rounded-2xl border border-line bg-surface">
              {FAQ.map(({ q, a }) => (
                <details key={q} className="group px-6 py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                    {q}<span className="ml-4 text-muted transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="rounded-[24px] bg-ink px-8 py-14 text-center text-white">
              <h2 className="text-[28px] font-semibold tracking-tight sm:text-[36px]">Empieza a ordenar tu vida hoy.</h2>
              <p className="mt-3 text-white/70">Crea tu cuenta en menos de un minuto.</p>
              <Link href={loggedIn ? "/dashboard" : "/registro"} className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-medium text-ink transition hover:bg-white/90">
                {loggedIn ? "Ir a mi panel" : "Crear cuenta gratis"} <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:px-8">
          <Logo size={22} />
          <p>© {new Date().getFullYear()} WORKY · Tu vida, tus finanzas, todo en orden.</p>
        </div>
      </footer>
    </div>
  );
}
