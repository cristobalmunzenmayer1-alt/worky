"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Search, Trash2, Users, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Skeleton, Stat } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { dayLabel, fullDateLabel, toISODate } from "@/lib/dates";
import { money } from "@/lib/format";
import { PLAN_PRICE } from "@/lib/plan";
import type { AdminClient, BankDetails, PaymentReport } from "@/lib/types";

type Kind = "admin" | "active" | "trial" | "expired" | "disabled";
const KIND_LABEL: Record<Kind, { label: string; tone: "positive" | "accent" | "warning" | "negative" | "neutral" }> = {
  admin: { label: "Administrador", tone: "neutral" },
  active: { label: "Activo", tone: "positive" },
  trial: { label: "En prueba", tone: "accent" },
  expired: { label: "Vencido", tone: "warning" },
  disabled: { label: "Desactivado", tone: "negative" },
};

function classify(c: AdminClient, trialDays: number, now: number): { kind: Kind; detail: string } {
  if (c.is_admin) return { kind: "admin", detail: "" };
  const end = c.current_period_end ? new Date(c.current_period_end).getTime() : null;
  if (c.status === "active" && (end === null || end > now)) {
    return { kind: "active", detail: end ? `hasta ${fullDateLabel(toISODate(new Date(end)))}` : "" };
  }
  if (c.status === "cancelled") return { kind: "disabled", detail: "" };
  const trialEnd = new Date(c.created_at).getTime() + trialDays * 86_400_000;
  if (trialEnd > now && c.status !== "active") {
    const d = Math.max(1, Math.ceil((trialEnd - now) / 86_400_000));
    return { kind: "trial", detail: `${d} ${d === 1 ? "día" : "días"} restantes` };
  }
  return { kind: "expired", detail: end ? `desde ${fullDateLabel(toISODate(new Date(end)))}` : "terminó la prueba" };
}

export function AdminView({ trialDays }: { trialDays: number }) {
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [reports, setReports] = useState<PaymentReport[]>([]);
  const [bank, setBank] = useState<BankDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"" | Kind>("");
  const [now] = useState(() => Date.now());
  const [toDelete, setToDelete] = useState<AdminClient | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const [c, r, b] = await Promise.all([
      sb.rpc("admin_list_clients"),
      sb.from("payment_reports").select("*").eq("status", "pending").order("created_at", { ascending: true }),
      sb.from("bank_details").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (c.error) setError(c.error.message);
    setClients((c.data as AdminClient[]) ?? []);
    setReports((r.data as PaymentReport[]) ?? []);
    setBank((b.data as BankDetails) ?? null);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(key: string, fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(key); setError(null);
    const { error } = await fn();
    if (error) setError(error.message);
    await load();
    setBusy(null);
  }
  const sb = () => createClient();
  const review = (id: string, approve: boolean) => act(`r-${id}`, () => sb().rpc("admin_review_payment", { p_report: id, p_approve: approve }));
  const setAccess = (c: AdminClient, action: "activate" | "deactivate") => {
    if (action === "deactivate" && !confirm(`¿Desactivar a ${c.full_name || c.email}? Perderá el acceso de inmediato.`)) return;
    return act(`${action}-${c.user_id}`, () => sb().rpc("admin_set_access", { p_user: c.user_id, p_action: action, p_months: 1 }));
  };

  const rows = useMemo(() => clients.map((c) => ({ c, ...classify(c, trialDays, now) })), [clients, trialDays, now]);
  const counts = useMemo(() => {
    const k = { admin: 0, active: 0, trial: 0, expired: 0, disabled: 0 } as Record<Kind, number>;
    rows.forEach((r) => k[r.kind]++);
    return k;
  }, [rows]);
  const shown = rows.filter((r) => (!filter || r.kind === filter) &&
    (!query || `${r.c.email} ${r.c.full_name ?? ""}`.toLowerCase().includes(query.toLowerCase())));
  const byId = new Map(clients.map((c) => [c.user_id, c]));

  return (
    <>
      <PageHeader title="Clientes" description="Revisa transferencias y administra el acceso de cada cliente." />
      {error && <div className="mb-4"><Alert tone="negative">{error}</Alert></div>}
      {notice && <div className="mb-4"><Alert tone="positive">{notice}</Alert></div>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[110px] rounded-[14px]" />) : <>
          <Stat label="Clientes" value={String(rows.length - counts.admin)} />
          <Stat label="Activos" value={String(counts.active)} tone="positive" />
          <Stat label="En prueba" value={String(counts.trial)} />
          <Stat label="Vencidos o desactivados" value={String(counts.expired + counts.disabled)} />
          <Stat label="Ingreso mensual" value={money(counts.active * PLAN_PRICE)} hint="Activos × $9.999" />
        </>}
      </div>

      <Card className="mt-6">
        <CardHeader title="Pagos por revisar" description="Confirma en tu banco que llegó la transferencia antes de aprobar." action={reports.length > 0 ? <Badge tone="warning">{reports.length}</Badge> : undefined} />
        <div className="p-5 pt-3">
          {loading ? <Skeleton className="h-16" /> : reports.length === 0 ? <p className="py-6 text-center text-sm text-muted">No hay pagos pendientes de revisión.</p> : (
            <ul className="divide-y divide-line">
              {reports.map((r) => {
                const c = byId.get(r.user_id);
                return (
                  <li key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{c?.full_name || c?.email || "Cliente"} <span className="font-normal text-muted">· {c?.email}</span></div>
                      <div className="text-xs text-muted">
                        <span className={`font-medium tabular ${Number(r.amount) < PLAN_PRICE ? "text-negative" : "text-ink"}`}>{money(r.amount)}</span> transferidos el {dayLabel(r.transfer_date)} · avisado el {dayLabel(toISODate(new Date(r.created_at)))}
                        {r.note && <> · “{r.note}”</>}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" variant="secondary" loading={busy === `r-${r.id}`} onClick={() => { if (confirm("¿Rechazar este aviso de pago?")) void review(r.id, false); }}><X className="size-3.5" />Rechazar</Button>
                      <Button size="sm" loading={busy === `r-${r.id}`} onClick={() => review(r.id, true)}><Check className="size-3.5" />Aprobar y activar 1 mes</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Todos los clientes" />
        <div className="p-5 pt-4">
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input className="pl-9" placeholder="Buscar por nombre o correo" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar cliente" />
            </div>
            <Select value={filter} onChange={(e) => setFilter(e.target.value as "" | Kind)} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k].label}</option>)}
            </Select>
          </div>
          {loading ? <Skeleton className="h-40" /> : shown.length === 0 ? <EmptyState icon={Users} title="Sin clientes" description="Aquí aparecerá cada persona que se registre en WORKY." /> : (
            <ul className="divide-y divide-line">
              {shown.map(({ c, kind, detail }) => (
                <li key={c.user_id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium">{c.full_name || "Sin nombre"}</span>
                      <Badge tone={KIND_LABEL[kind].tone}>{KIND_LABEL[kind].label}</Badge>
                      {c.pending_reports > 0 && <Badge tone="warning">Pago por revisar</Badge>}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted">
                      {c.email} · registrado el {dayLabel(toISODate(new Date(c.created_at)))}{detail && ` · ${detail}`}
                      {Number(c.total_approved) > 0 && ` · pagado en total ${money(c.total_approved)}`}
                    </div>
                  </div>
                  {!c.is_admin && (
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" variant="secondary" loading={busy === `activate-${c.user_id}`} onClick={() => setAccess(c, "activate")}>
                        {kind === "active" ? "Sumar 1 mes" : "Activar 1 mes"}
                      </Button>
                      {kind !== "disabled" && (
                        <Button size="sm" variant="danger" loading={busy === `deactivate-${c.user_id}`} onClick={() => setAccess(c, "deactivate")}>Desactivar</Button>
                      )}
                      <Button size="sm" variant="ghost" className="text-negative hover:bg-negative-soft" onClick={() => { setNotice(null); setToDelete(c); }} aria-label={`Eliminar a ${c.email}`} title="Eliminar cuenta">
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {bank && <BankForm initial={bank} onSaved={load} />}

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Eliminar cuenta permanentemente"
        description="Esta acción no se puede deshacer.">
        {toDelete && <DeleteForm client={toDelete} onCancel={() => setToDelete(null)}
          onDeleted={async () => { const email = toDelete.email; await load(); setToDelete(null); setNotice(`Se eliminó la cuenta de ${email}.`); }} />}
      </Modal>
    </>
  );
}

function BankForm({ initial, onSaved }: { initial: BankDetails; onSaved: () => void }) {
  const [v, setV] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);
  const set = (k: keyof BankDetails) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null);
    const { error } = await createClient().from("bank_details").update({
      bank: v.bank.trim(), account_type: v.account_type.trim(), account_number: v.account_number.trim(),
      holder_name: v.holder_name.trim(), holder_rut: v.holder_rut.trim(), email: v.email.trim(), updated_at: new Date().toISOString(),
    }).eq("id", 1);
    setSaving(false);
    if (error) return setMsg({ tone: "negative", text: error.message });
    setMsg({ tone: "positive", text: "Datos bancarios guardados. Tus clientes ya los ven en Suscripción." });
    onSaved();
  }

  return (
    <Card className="mt-6">
      <CardHeader title="Datos bancarios" description="Se muestran a tus clientes en la página Suscripción." />
      <form onSubmit={save} className="space-y-4 p-5">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Banco"><Input required value={v.bank} onChange={set("bank")} placeholder="Ej: Banco de Chile" /></Field>
          <Field label="Tipo de cuenta">
            <Select required value={v.account_type} onChange={set("account_type")}>
              <option value="">Selecciona</option>
              <option>Cuenta corriente</option><option>Cuenta vista</option><option>Cuenta RUT</option><option>Cuenta de ahorro</option>
            </Select>
          </Field>
          <Field label="Número de cuenta"><Input required value={v.account_number} onChange={set("account_number")} inputMode="numeric" /></Field>
          <Field label="Nombre del titular"><Input required value={v.holder_name} onChange={set("holder_name")} /></Field>
          <Field label="RUT del titular"><Input required value={v.holder_rut} onChange={set("holder_rut")} placeholder="12.345.678-9" /></Field>
          <Field label="Correo para comprobantes" hint="Opcional"><Input type="email" value={v.email} onChange={set("email")} /></Field>
        </div>
        <Button type="submit" loading={saving}>Guardar datos bancarios</Button>
      </form>
    </Card>
  );
}

function DeleteForm({ client, onCancel, onDeleted }: { client: AdminClient; onCancel: () => void; onDeleted: () => void }) {
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const match = typed.trim().toLowerCase() === client.email.toLowerCase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!match) return;
    setDeleting(true); setError(null);
    const { error } = await createClient().rpc("admin_delete_user", { p_user: client.user_id });
    if (error) { setError(error.message); setDeleting(false); return; }
    onDeleted();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <div className="text-sm text-ink-2">
        Se borrará la cuenta de <b className="text-ink">{client.full_name || client.email}</b> y <b className="text-ink">todos sus datos</b>: gastos, ingresos, presupuestos, ahorros, calendario, objetivos, hábitos, tareas, avisos de pago y suscripción. Podrá volver a registrarse con el mismo correo como cuenta nueva.
      </div>
      <Field label={`Escribe ${client.email} para confirmar`}>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" placeholder={client.email} />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="danger" disabled={!match} loading={deleting}><Trash2 className="size-4" />Eliminar para siempre</Button>
      </div>
    </form>
  );
}
