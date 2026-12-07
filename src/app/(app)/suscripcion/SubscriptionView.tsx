"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Send } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, Field, Input, PageHeader, Skeleton } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { translateError } from "@/hooks/useCollection";
import type { AccessState } from "@/lib/access";
import { dayLabel, fullDateLabel, toISODate, todayISO } from "@/lib/dates";
import { money } from "@/lib/format";
import { PLAN_PRICE } from "@/lib/plan";
import type { BankDetails, PaymentReport } from "@/lib/types";

const FEATURES = [
  "Gastos, ingresos y presupuestos ilimitados",
  "Metas de ahorro con seguimiento de aportes",
  "Calendario de pagos y recordatorios",
  "Objetivos personales, hábitos y tareas",
  "Estadísticas y comparación entre meses",
];

const REPORT_STATUS = {
  pending: { label: "En revisión", tone: "warning" as const },
  approved: { label: "Aprobado", tone: "positive" as const },
  rejected: { label: "Rechazado", tone: "negative" as const },
};

export function SubscriptionView({ access, email, required }: { access: AccessState; email: string; required: boolean }) {
  const [bank, setBank] = useState<BankDetails | null>(null);
  const [reports, setReports] = useState<PaymentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState(String(PLAN_PRICE));
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [ack, setAck] = useState(false);
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const [b, r] = await Promise.all([
      sb.from("bank_details").select("*").eq("id", 1).maybeSingle(),
      sb.from("payment_reports").select("*").order("created_at", { ascending: false }).limit(12),
    ]);
    setBank((b.data as BankDetails) ?? null);
    setReports((r.data as PaymentReport[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const sub = access.subscription;
  const isActive = access.kind === "active";
  const endLabel = sub?.current_period_end ? fullDateLabel(toISODate(new Date(sub.current_period_end))) : null;
  const pending = reports.some((r) => r.status === "pending");
  const bankReady = !!bank && !!bank.account_number && !!bank.bank;

  async function report(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return setMsg({ tone: "negative", text: "Ingresa el monto transferido." });
    if (!ack) return setMsg({ tone: "negative", text: "Confirma que leíste las condiciones del plan antes de enviar el aviso." });
    setSending(true); setMsg(null);
    const { error } = await createClient().from("payment_reports").insert({ amount: Math.round(n), transfer_date: date, note: note.trim(), withdrawal_notice_accepted: true });
    setSending(false);
    if (error) return setMsg({ tone: "negative", text: translateError(error.message) });
    setNote("");
    setAck(false);
    setMsg({ tone: "positive", text: "¡Gracias! Recibimos tu aviso. Activaremos tu plan apenas confirmemos la transferencia." });
    await load();
  }

  return (
    <>
      <PageHeader title="Suscripción" description="Un solo plan con todo incluido. Pago mensual por transferencia." />

      <div className="mb-6 space-y-3">
        {required && !isActive && <Alert tone="warning" title="Tu acceso está pausado">Tu prueba gratuita o tu último mes pagado terminó. Transfiere para seguir usando WORKY; tus datos están guardados.</Alert>}
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold tracking-[0.12em]">WORKY PRO</div>
              {isActive ? <Badge tone="positive">Activo</Badge> : access.kind === "trial" ? <Badge tone="accent">Prueba · {access.daysLeft} {access.daysLeft === 1 ? "día" : "días"}</Badge> : <Badge tone="negative">Sin acceso</Badge>}
            </div>
            <div className="mt-5 flex items-baseline gap-1.5">
              <span className="text-[40px] font-semibold tracking-tight tabular">{money(PLAN_PRICE)}</span>
              <span className="text-muted">CLP / mes · IVA incluido</span>
            </div>
            <p className="mt-2 text-sm text-muted">
              {isActive && endLabel ? <>Tu plan está pagado hasta el <b className="text-ink">{endLabel}</b>.</>
                : access.kind === "trial" ? <>Tu prueba gratuita termina el <b className="text-ink">{fullDateLabel(toISODate(new Date(access.endsAt)))}</b>.</>
                : "Transfiere para activar tu plan."}
            </p>
            <ul className="mt-6 space-y-2.5">
              {FEATURES.map((f) => <li key={f} className="flex items-start gap-2.5 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-positive" />{f}</li>)}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Mis avisos de pago" />
            <div className="p-5 pt-3">
              {loading ? <Skeleton className="h-16" /> : reports.length === 0 ? <p className="py-6 text-center text-sm text-muted">Todavía no has enviado avisos de transferencia.</p> : (
                <ul className="divide-y divide-line">
                  {reports.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div><div className="font-medium tabular">{money(r.amount)}</div><div className="text-xs text-muted">Transferido el {dayLabel(r.transfer_date)}{r.boleta && <> · Boleta N° {r.boleta}</>}</div></div>
                      <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="1. Transfiere a esta cuenta" />
            <div className="p-5 pt-4">
              {loading ? <Skeleton className="h-40" /> : !bankReady ? (
                <Alert tone="neutral" title="Datos bancarios pendientes">Pronto verás aquí la cuenta para transferir. Si necesitas pagar ahora, contáctanos.</Alert>
              ) : (
                <dl className="divide-y divide-line rounded-xl border border-line text-sm">
                  <Row label="Banco" value={bank!.bank} />
                  <Row label="Tipo de cuenta" value={bank!.account_type} />
                  <Row label="Número de cuenta" value={bank!.account_number} copy />
                  <Row label="Titular" value={bank!.holder_name} />
                  <Row label="RUT" value={bank!.holder_rut} copy />
                  {bank!.email && <Row label="Correo" value={bank!.email} copy />}
                  <Row label="Monto" value={money(PLAN_PRICE)} copy={String(PLAN_PRICE)} />
                  <Row label="Comentario" value={email} copy hint="Escribe tu correo en el comentario de la transferencia" />
                </dl>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="2. Avísanos que transferiste" description="Revisamos la transferencia y activamos tu plan por un mes." />
            <form onSubmit={report} className="space-y-4 p-5">
              {pending && <Alert tone="accent">Tienes un aviso en revisión. Te activaremos apenas confirmemos el pago.</Alert>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Monto transferido (CLP)"><Input type="number" inputMode="numeric" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} className="tabular" /></Field>
                <Field label="Fecha de la transferencia"><Input type="date" required max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              </div>
              <Field label="Comentario" hint="Opcional: banco de origen, nombre del titular, etc."><Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <div className="rounded-xl border border-line bg-canvas p-4 text-[13px] leading-relaxed text-ink-2">
                <p className="font-medium text-ink">Condiciones antes de pagar</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  <li>Precio: {money(PLAN_PRICE)} CLP por un mes de WORKY PRO, IVA incluido. Recibirás tu boleta electrónica.</li>
                  <li>No hay renovación automática ni cobros sin tu acción: cada mes pagas solo si quieres seguir.</li>
                  <li>
                    <b className="text-ink">Sin derecho a retracto:</b> como tuviste 7 días de prueba gratis para conocer el servicio,
                    una vez activado el mes pagado no aplica el derecho de retracto (art. 3 bis de la Ley 19.496), lo que
                    se informa aquí de forma previa. Esto no afecta tus derechos si el servicio falla o no corresponde a lo ofrecido.
                  </li>
                </ul>
                <label className="mt-3 flex items-start gap-2.5">
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-ink)]" />
                  <span>Leí y acepto estas condiciones y los <Link href="/terminos" target="_blank" className="underline">Términos</Link>.</span>
                </label>
              </div>
              <Button type="submit" loading={sending} disabled={!bankReady || !ack}><Send className="size-4" />Ya transferí</Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value, copy, hint }: { label: string; value: string; copy?: boolean | string; hint?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="truncate font-medium text-ink">{value || "—"}</dd>
        {hint && <div className="text-[11px] text-muted">{hint}</div>}
      </div>
      {copy && value && (
        <button type="button" aria-label={`Copiar ${label.toLowerCase()}`}
          onClick={async () => { try { await navigator.clipboard.writeText(typeof copy === "string" ? copy : value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* sin permiso de portapapeles */ } }}
          className="shrink-0 rounded-lg p-2 text-muted hover:bg-black/[0.05] hover:text-ink">
          {done ? <Check className="size-4 text-positive" /> : <Copy className="size-4" />}
        </button>
      )}
    </div>
  );
}


