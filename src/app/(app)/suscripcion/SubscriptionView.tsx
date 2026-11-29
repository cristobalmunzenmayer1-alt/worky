"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CreditCard, ShieldCheck } from "lucide-react";
import { Alert, Badge, Button, Card, PageHeader } from "@/components/ui/primitives";
import type { AccessState } from "@/lib/access";
import { fullDateLabel, toISODate } from "@/lib/dates";
import { money } from "@/lib/format";

const FEATURES = [
  "Gastos, ingresos y presupuestos ilimitados",
  "Metas de ahorro con seguimiento de aportes",
  "Calendario de pagos y recordatorios",
  "Objetivos personales, hábitos y tareas",
  "Estadísticas y comparación entre meses",
  "WORKY AI, tu asistente financiero",
];

const STATUS_LABEL: Record<string, { label: string; tone: "positive" | "warning" | "negative" | "neutral" }> = {
  active: { label: "Activa", tone: "positive" },
  pending: { label: "Pago pendiente", tone: "warning" },
  paused: { label: "Pausada", tone: "warning" },
  past_due: { label: "Pago atrasado", tone: "negative" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

export function SubscriptionView({ access, paymentsReady, returned, required }: {
  access: AccessState; paymentsReady: boolean; returned: boolean; required: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"checkout" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sub = access.subscription;
  const isPaid = access.kind === "active";
  const canCancel = !!sub && sub.status !== "cancelled" && sub.status !== "pending";
  const endLabel = sub?.current_period_end ? fullDateLabel(toISODate(new Date(sub.current_period_end))) : null;

  async function checkout() {
    setLoading("checkout"); setError(null);
    const res = await fetch("/api/subscription/checkout", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.url) { setError(body.error ?? "No pudimos iniciar el pago."); setLoading(null); return; }
    window.location.href = body.url;
  }

  async function cancel() {
    if (!confirm("¿Seguro que quieres cancelar WORKY PRO? Mantendrás el acceso hasta el fin del período pagado.")) return;
    setLoading("cancel"); setError(null);
    const res = await fetch("/api/subscription/cancel", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setLoading(null);
    if (!res.ok) { setError(body.error ?? "No pudimos cancelar."); return; }
    router.refresh();
  }

  return (
    <>
      <PageHeader title="Suscripción" description="Un solo plan con todo incluido." />

      <div className="mb-6 space-y-3">
        {required && !isPaid && <Alert tone="warning" title="Tu período de prueba terminó">Activa WORKY PRO para seguir usando todas las funciones. Tus datos están guardados y seguros.</Alert>}
        {returned && !isPaid && (
          <Alert tone="accent" title="Estamos confirmando tu pago">
            Volviste desde Mercado Pago. La suscripción se activará automáticamente apenas Mercado Pago nos confirme el pago (suele tardar unos segundos o minutos).{" "}
            <button className="underline" onClick={() => router.refresh()}>Actualizar estado</button>
          </Alert>
        )}
        {returned && isPaid && <Alert tone="positive" title="¡Bienvenido a WORKY PRO!">Tu pago fue confirmado por Mercado Pago.</Alert>}
        {error && <Alert tone="negative">{error}</Alert>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-7">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold tracking-[0.12em]">WORKY PRO</div>
            {sub && STATUS_LABEL[sub.status] && <Badge tone={STATUS_LABEL[sub.status].tone}>{STATUS_LABEL[sub.status].label}</Badge>}
            {!sub && access.kind === "trial" && <Badge tone="accent">Prueba · {access.daysLeft} {access.daysLeft === 1 ? "día" : "días"}</Badge>}
          </div>
          <div className="mt-5 flex items-baseline gap-1.5">
            <span className="text-[40px] font-semibold tracking-tight tabular">{money(9999)}</span>
            <span className="text-muted">CLP / mes</span>
          </div>
          <p className="mt-1 text-sm text-muted">Renovación mensual automática. Cancela cuando quieras.</p>
          <ul className="mt-6 space-y-2.5">
            {FEATURES.map((f) => <li key={f} className="flex items-start gap-2.5 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-positive" />{f}</li>)}
          </ul>
          <div className="mt-7">
            {isPaid && sub?.status === "active" ? (
              <p className="text-sm text-muted">{endLabel ? <>Próxima renovación cerca del <b className="text-ink">{endLabel}</b>.</> : "Tu suscripción está activa."}</p>
            ) : isPaid ? (
              <p className="text-sm text-muted">Tienes acceso hasta el <b className="text-ink">{endLabel}</b>.</p>
            ) : paymentsReady ? (
              <Button size="lg" className="w-full sm:w-auto" onClick={checkout} loading={loading === "checkout"}><CreditCard className="size-4" />Suscribirme con Mercado Pago</Button>
            ) : (
              <Alert tone="neutral" title="Pagos en configuración">
                La integración con Mercado Pago está preparada, pero aún faltan las credenciales del comercio. Todavía no es posible suscribirse; no se realizará ningún cobro.
              </Alert>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-[15px] font-semibold">Estado de tu cuenta</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Acceso</dt><dd className="font-medium">{access.kind === "active" ? "WORKY PRO" : access.kind === "trial" ? "Prueba gratuita" : "Sin acceso"}</dd></div>
              {access.kind === "trial" && <div className="flex justify-between"><dt className="text-muted">La prueba termina</dt><dd>{fullDateLabel(toISODate(new Date(access.endsAt)))}</dd></div>}
              {sub && <div className="flex justify-between"><dt className="text-muted">Proveedor</dt><dd>Mercado Pago</dd></div>}
              {endLabel && <div className="flex justify-between"><dt className="text-muted">Período pagado hasta</dt><dd>{endLabel}</dd></div>}
            </dl>
            {canCancel && (
              <Button variant="danger" size="sm" className="mt-6" onClick={cancel} loading={loading === "cancel"}>Cancelar suscripción</Button>
            )}
          </Card>
          <Card className="p-6">
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-positive" />
              <div className="text-sm text-ink-2">
                <div className="font-medium text-ink">Pagos seguros</div>
                El pago se procesa en Mercado Pago; WORKY nunca ve ni guarda los datos de tu tarjeta. Tu suscripción solo se activa cuando Mercado Pago confirma el pago.
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
