"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, KeyRound, MessageSquare, Search, Trash2, Users, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Skeleton, Stat, Textarea } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { dayLabel, fullDateLabel, toISODate } from "@/lib/dates";
import { money } from "@/lib/format";
import { PLAN_PRICE } from "@/lib/plan";
import { PRIVACY_KINDS } from "../configuracion/DataRights";
import type { AdminClient, BankDetails, PaymentReport } from "@/lib/types";

type State = "admin" | "active" | "trial" | "expired" | "disabled";
type FilterValue = "" | State | "due_soon";
const STATE_LABEL: Record<State, { label: string; tone: "positive" | "accent" | "warning" | "negative" | "neutral" }> = {
  admin: { label: "Administrador", tone: "neutral" },
  active: { label: "Activo", tone: "positive" },
  trial: { label: "En prueba", tone: "accent" },
  expired: { label: "Vencido", tone: "warning" },
  disabled: { label: "Desactivado", tone: "negative" },
};
const PAGE = 25;

interface PendingReport extends PaymentReport { client?: { email: string; full_name: string | null } }

function dueText(c: AdminClient, now: number) {
  if (!c.due_at) return "";
  const due = new Date(c.due_at).getTime();
  const label = fullDateLabel(toISODate(new Date(due)));
  if (c.state === "active") return `pagado hasta el ${label}`;
  if (c.state === "trial") {
    const d = Math.max(1, Math.ceil((due - now) / 86_400_000));
    return `prueba: ${d} ${d === 1 ? "día" : "días"} (hasta el ${label})`;
  }
  if (c.state === "expired") return `vencido desde el ${label}`;
  return "";
}

export function AdminView({ trialDays, appUrl }: { trialDays: number; appUrl: string }) {
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [reports, setReports] = useState<PendingReport[]>([]);
  const [bank, setBank] = useState<BankDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterValue>("");
  const [page, setPage] = useState(0);
  const [toDelete, setToDelete] = useState<AdminClient | null>(null);
  const [pwClient, setPwClient] = useState<AdminClient | null>(null);
  const [msgClient, setMsgClient] = useState<AdminClient | null>(null);
  const [now] = useState(() => Date.now());

  // Búsqueda con pequeña espera para no consultar en cada tecla.
  useEffect(() => { const t = setTimeout(() => { setSearch(query.trim()); setPage(0); }, 300); return () => clearTimeout(t); }, [query]);

  const loadList = useCallback(async () => {
    setListLoading(true);
    const { data, error } = await createClient().rpc("admin_list_clients", {
      p_search: search, p_state: filter, p_trial_days: trialDays, p_limit: PAGE, p_offset: page * PAGE,
    });
    if (error) setError(error.message);
    const rows = (data ?? []) as AdminClient[];
    setClients(rows);
    setTotal(rows.length ? Number(rows[0].total_count) : 0);
    setListLoading(false);
  }, [search, filter, page, trialDays]);

  const loadSummary = useCallback(async () => {
    const sb = createClient();
    const [c, r, b] = await Promise.all([
      sb.rpc("admin_client_counts", { p_trial_days: trialDays }),
      sb.from("payment_reports").select("*").eq("status", "pending").order("created_at", { ascending: true }).limit(100),
      sb.from("bank_details").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (c.error) setError(c.error.message);
    setCounts(Object.fromEntries(((c.data ?? []) as { state: string; total: number }[]).map((x) => [x.state, Number(x.total)])));
    const pending = (r.data ?? []) as PendingReport[];
    // Datos de contacto de quienes tienen pagos por revisar.
    if (pending.length) {
      const { data } = await sb.rpc("admin_list_clients", { p_search: "", p_state: "", p_trial_days: trialDays, p_limit: 200, p_offset: 0 });
      const map = new Map(((data ?? []) as AdminClient[]).map((x) => [x.user_id, x]));
      pending.forEach((p) => { const x = map.get(p.user_id); if (x) p.client = { email: x.email, full_name: x.full_name }; });
    }
    setReports(pending);
    setBank((b.data as BankDetails) ?? null);
    setLoading(false);
  }, [trialDays]);

  useEffect(() => { void loadSummary(); }, [loadSummary]);
  useEffect(() => { void loadList(); }, [loadList]);
  const reloadAll = async () => { await Promise.all([loadSummary(), loadList()]); };

  async function act(key: string, fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(key); setError(null); setNotice(null);
    const { error } = await fn();
    if (error) setError(error.message);
    await reloadAll();
    setBusy(null);
  }
  const [boletas, setBoletas] = useState<Record<string, string>>({});
  const review = (id: string, approve: boolean) =>
    act(`r-${id}`, () => createClient().rpc("admin_review_payment", { p_report: id, p_approve: approve, p_boleta: approve ? (boletas[id] ?? "").trim() || null : null }));
  const setAccess = (c: AdminClient, action: "activate" | "deactivate") => {
    if (action === "deactivate" && !confirm(`¿Desactivar a ${c.full_name || c.email}? Perderá el acceso de inmediato.`)) return;
    return act(`${action}-${c.user_id}`, () => createClient().rpc("admin_set_access", { p_user: c.user_id, p_action: action, p_months: 1 }));
  };

  const clientsTotal = Object.entries(counts).filter(([k]) => k !== "admin" && k !== "due_soon").reduce((a, [, v]) => a + v, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeader title="Clientes" description="Revisa transferencias y administra el acceso de cada cliente." />
      {error && <div className="mb-4"><Alert tone="negative">{error}</Alert></div>}
      {notice && <div className="mb-4"><Alert tone="positive">{notice}</Alert></div>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[110px] rounded-[14px]" />) : <>
          <Stat label="Clientes" value={String(clientsTotal)} />
          <Stat label="Activos" value={String(counts.active ?? 0)} tone="positive" />
          <Stat label="En prueba" value={String(counts.trial ?? 0)} />
          <Stat label="Por vencer (5 días)" value={String(counts.due_soon ?? 0)} hint={(counts.due_soon ?? 0) > 0 ? <button className="underline" onClick={() => { setFilter("due_soon"); setPage(0); }}>Ver clientes</button> : undefined} />
          <Stat label="Ingreso mensual" value={money((counts.active ?? 0) * PLAN_PRICE)} hint="Activos × $9.999" />
        </>}
      </div>

      <Card className="mt-6">
        <CardHeader title="Pagos por revisar" description="Confirma en tu banco que llegó la transferencia antes de aprobar." action={reports.length > 0 ? <Badge tone="warning">{reports.length}</Badge> : undefined} />
        <div className="p-5 pt-3">
          {loading ? <Skeleton className="h-16" /> : reports.length === 0 ? <p className="py-6 text-center text-sm text-muted">No hay pagos pendientes de revisión.</p> : (
            <ul className="divide-y divide-line">
              {reports.map((r) => (
                <li key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{r.client?.full_name || r.client?.email || "Cliente"} <span className="font-normal text-muted">· {r.client?.email}</span></div>
                    <div className="text-xs text-muted">
                      <span className={`font-medium tabular ${Number(r.amount) < PLAN_PRICE ? "text-negative" : "text-ink"}`}>{money(r.amount)}</span> transferidos el {dayLabel(r.transfer_date)} · avisado el {dayLabel(toISODate(new Date(r.created_at)))}
                      {r.note && <> · “{r.note}”</>}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Input className="h-8 w-36 text-sm" placeholder="N° boleta SII" maxLength={40} aria-label="Número de boleta"
                      value={boletas[r.id] ?? ""} onChange={(e) => setBoletas((b) => ({ ...b, [r.id]: e.target.value }))} />
                    <Button size="sm" variant="secondary" loading={busy === `r-${r.id}`} onClick={() => { if (confirm("¿Rechazar este aviso de pago?")) void review(r.id, false); }}><X className="size-3.5" />Rechazar</Button>
                    <Button size="sm" loading={busy === `r-${r.id}`} onClick={() => review(r.id, true)}><Check className="size-3.5" />Aprobar y activar 1 mes</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Todos los clientes" description={listLoading ? undefined : `${total} ${total === 1 ? "resultado" : "resultados"}`} />
        <div className="p-5 pt-4">
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input className="pl-9" placeholder="Buscar por nombre o correo" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar cliente" />
            </div>
            <Select value={filter} onChange={(e) => { setFilter(e.target.value as FilterValue); setPage(0); }} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              <option value="due_soon">Por vencer (5 días)</option>
              <option value="active">Activos</option>
              <option value="trial">En prueba</option>
              <option value="expired">Vencidos</option>
              <option value="disabled">Desactivados</option>
              <option value="admin">Administradores</option>
            </Select>
          </div>
          {listLoading ? <Skeleton className="h-40" /> : clients.length === 0 ? <EmptyState icon={Users} title="Sin clientes" description={search || filter ? "No hay clientes con ese filtro." : "Aquí aparecerá cada persona que se registre en WORKY."} /> : (
            <ul className="divide-y divide-line">
              {clients.map((c) => {
                const st = (c.state as State) ?? "expired";
                return (
                  <li key={c.user_id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{c.full_name || "Sin nombre"}</span>
                        <Badge tone={STATE_LABEL[st].tone}>{STATE_LABEL[st].label}</Badge>
                        {c.pending_reports > 0 && <Badge tone="warning">Pago por revisar</Badge>}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted">
                        {c.email} · registrado el {dayLabel(toISODate(new Date(c.created_at)))}
                        {dueText(c, now) && ` · ${dueText(c, now)}`}
                        {Number(c.total_approved) > 0 && ` · pagado en total ${money(c.total_approved)}`}
                      </div>
                    </div>
                    {!c.is_admin && (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button size="sm" variant="secondary" loading={busy === `activate-${c.user_id}`} onClick={() => setAccess(c, "activate")}>
                          {st === "active" ? "Sumar 1 mes" : "Activar 1 mes"}
                        </Button>
                        {st !== "disabled" && (
                          <Button size="sm" variant="danger" loading={busy === `deactivate-${c.user_id}`} onClick={() => setAccess(c, "deactivate")}>Desactivar</Button>
                        )}
                        <Button size="sm" variant="ghost" title="Enviar mensaje" aria-label={`Enviar mensaje a ${c.email}`}
                          onClick={() => { setNotice(null); setMsgClient(c); }}>
                          <MessageSquare className="size-4" />
                        </Button>
                        <Button size="sm" variant="ghost" title="Cambiar contraseña" aria-label={`Cambiar contraseña de ${c.email}`}
                          onClick={() => { setNotice(null); setPwClient(c); }}>
                          <KeyRound className="size-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="text-negative hover:bg-negative-soft" onClick={() => { setNotice(null); setToDelete(c); }} aria-label={`Eliminar a ${c.email}`} title="Eliminar cuenta">
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
              <span className="text-muted">Página {page + 1} de {pages}</span>
              <div className="flex gap-1">
                <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Página anterior"><ChevronLeft className="size-4" /></Button>
                <Button size="sm" variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} aria-label="Página siguiente"><ChevronRight className="size-4" /></Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {bank && <BankForm initial={bank} onSaved={loadSummary} />}

      <PrivacyRequests />
      <AuditLog />

      <Modal open={!!pwClient} onClose={() => setPwClient(null)} title="Cambiar contraseña" description={pwClient?.email}>
        {pwClient && <SetPasswordForm client={pwClient} onCancel={() => setPwClient(null)}
          onDone={() => { const email = pwClient.email; setPwClient(null); setNotice(`Contraseña actualizada para ${email}. Respóndele a su correo para avisarle.`); }} />}
      </Modal>

      <Modal open={!!msgClient} onClose={() => setMsgClient(null)} title="Enviar mensaje" description={msgClient?.email}>
        {msgClient && <MessageForm client={msgClient} onCancel={() => setMsgClient(null)}
          onSent={() => { const email = msgClient.email; setMsgClient(null); setNotice(`Mensaje enviado a ${email}. Lo verá al entrar a WORKY.`); }} />}
      </Modal>

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Eliminar cuenta permanentemente" description="Esta acción no se puede deshacer.">
        {toDelete && <DeleteForm client={toDelete} onCancel={() => setToDelete(null)}
          onDeleted={async () => { const email = toDelete.email; await reloadAll(); setToDelete(null); setNotice(`Se eliminó la cuenta de ${email}.`); }} />}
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

function SetPasswordForm({ client, onCancel, onDone }: { client: AdminClient; onCancel: () => void; onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (!confirmed) return setError("Confirma que la solicitud llegó desde el correo de la cuenta.");
    setSaving(true); setError(null);
    const { error } = await createClient().rpc("admin_set_password", { p_user: client.user_id, p_password: pw });
    setSaving(false);
    if (error) return setError(error.message);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <p className="text-sm text-ink-2">Escribe la contraseña que <b className="text-ink">{client.full_name || client.email}</b> te pidió por correo. La anterior dejará de funcionar.</p>
      <Field label="Nueva contraseña" hint="Mínimo 8 caracteres.">
        <Input value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} maxLength={72} />
      </Field>
      <label className="flex items-start gap-2.5 text-sm text-ink-2">
        <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-ink)]" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>Verifiqué que el correo con la solicitud llegó desde <b className="break-all text-ink">{client.email}</b>.</span>
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={saving} disabled={pw.length < 8 || !confirmed}>Guardar contraseña</Button>
      </div>
    </form>
  );
}

type SentMessage = { id: string; body: string; created_at: string; read_at: string | null };

const MAX_MSG = 1000;
const when = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function MessageForm({ client, onCancel, onSent }: { client: AdminClient; onCancel: () => void; onSent: () => void }) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SentMessage[] | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await createClient().rpc("admin_list_messages", { p_user: client.user_id });
    if (error) { setError(error.message); setHistory([]); return; }
    setHistory((data ?? []) as SentMessage[]);
  }, [client.user_id]);

  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return setError("Escribe un mensaje.");
    setSending(true); setError(null);
    const { error } = await createClient().rpc("admin_send_message", { p_user: client.user_id, p_body: text });
    setSending(false);
    if (error) return setError(error.message);
    onSent();
  }

  async function remove(id: string) {
    const { error } = await createClient().rpc("admin_delete_message", { p_id: id });
    if (error) return setError(error.message);
    setHistory((h) => (h ?? []).filter((m) => m.id !== id));
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="negative">{error}</Alert>}
      <p className="text-sm text-ink-2">
        <b className="text-ink">{client.full_name || client.email}</b> lo verá como aviso la próxima vez que entre a WORKY.
      </p>
      <Field label="Mensaje" hint={`${body.trim().length}/${MAX_MSG} caracteres`}>
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={MAX_MSG} rows={5}
          placeholder="Hola, te escribo para contarte que…" autoFocus />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={sending} disabled={!body.trim()}>Enviar mensaje</Button>
      </div>

      <div className="border-t border-line pt-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Mensajes enviados</p>
        {history === null ? (
          <Skeleton className="h-12 w-full" />
        ) : history.length === 0 ? (
          <p className="text-sm text-muted">Aún no le has enviado mensajes.</p>
        ) : (
          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {history.map((m) => (
              <li key={m.id} className="rounded-lg border border-line bg-canvas p-3">
                <p className="whitespace-pre-wrap break-words text-sm text-ink">{m.body}</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
                  <span>
                    {when(m.created_at)} · {m.read_at ? <span className="text-positive">Leído {when(m.read_at)}</span> : "Sin leer"}
                  </span>
                  <button type="button" onClick={() => remove(m.id)} className="rounded p-1 hover:bg-negative-soft hover:text-negative"
                    aria-label="Borrar mensaje" title="Borrar mensaje">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}

type PrivacyRow = { id: string; email: string; kind: string; message: string; status: string; response: string | null; created_at: string; resolved_at: string | null };

/** Solicitudes de derechos (ARCOP) y reclamos: plazo legal de 30 días corridos. */
function PrivacyRequests() {
  const [rows, setRows] = useState<PrivacyRow[] | null>(null);
  const [answer, setAnswer] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await createClient().rpc("admin_list_privacy_requests");
    if (error) setError(error.message);
    setRows((data as PrivacyRow[]) ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function resolve(id: string) {
    const text = (answer[id] ?? "").trim();
    if (text.length < 5) { setError("Escribe una respuesta para el cliente."); return; }
    setBusy(id); setError(null);
    const { error } = await createClient().rpc("admin_resolve_privacy_request", { p_id: id, p_response: text });
    setBusy(null);
    if (error) { setError(error.message); return; }
    await load();
  }

  const pending = rows?.filter((r) => r.status === "pendiente") ?? [];
  return (
    <Card className="mt-6">
      <CardHeader title="Solicitudes de privacidad y reclamos" description="Por ley debes responder dentro de 30 días corridos. La respuesta le llega al cliente como mensaje."
        action={pending.length > 0 ? <Badge tone="warning">{pending.length}</Badge> : undefined} />
      <div className="p-5 pt-3">
        {error && <div className="mb-3"><Alert tone="negative">{error}</Alert></div>}
        {rows === null ? <Skeleton className="h-16" /> : rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">No hay solicitudes.</p> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const due = new Date(new Date(r.created_at).getTime() + 30 * 86_400_000);
              const late = r.status === "pendiente" && due.getTime() < Date.now();
              return (
                <li key={r.id} className="py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{PRIVACY_KINDS[r.kind]?.split(":")[0] ?? r.kind} <span className="font-normal text-muted">· {r.email}</span></span>
                    {r.status === "respondida" ? <Badge tone="positive">Respondida</Badge>
                      : <Badge tone={late ? "negative" : "warning"}>{late ? "Plazo vencido" : `Responder antes del ${due.toLocaleDateString("es-CL")}`}</Badge>}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-ink-2">{r.message}</p>
                  <p className="text-xs text-muted">Recibida el {new Date(r.created_at).toLocaleDateString("es-CL")}</p>
                  {r.status === "respondida" ? (
                    <p className="mt-2 rounded-lg bg-canvas p-2 text-[13px] text-ink-2"><b>Tu respuesta:</b> {r.response}</p>
                  ) : (
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <Textarea rows={2} maxLength={1000} placeholder="Respuesta para el cliente" value={answer[r.id] ?? ""}
                        onChange={(e) => setAnswer((a) => ({ ...a, [r.id]: e.target.value }))} />
                      <Button size="sm" className="shrink-0 self-end" loading={busy === r.id} onClick={() => resolve(r.id)}>Responder</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

type AuditRow = { created_at: string; admin_email: string | null; action: string; target_email: string | null; details: Record<string, unknown> | null };
const AUDIT_LABEL: Record<string, string> = {
  activar: "Activó acceso", desactivar: "Desactivó acceso", "cambiar_contraseña": "Cambió contraseña",
  eliminar_cuenta: "Eliminó cuenta", enviar_mensaje: "Envió mensaje", aprobar_pago: "Aprobó pago",
  rechazar_pago: "Rechazó pago", responder_solicitud: "Respondió solicitud", cliente_elimino_su_cuenta: "Cliente eliminó su cuenta",
};

/** Bitácora de acciones administrativas (responsabilidad proactiva). */
function AuditLog() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  useEffect(() => {
    createClient().rpc("admin_list_audit", { p_limit: 50 }).then(({ data }) => setRows((data as AuditRow[]) ?? []));
  }, []);
  return (
    <Card className="mt-6">
      <CardHeader title="Registro de acciones" description="Últimas 50 acciones sobre cuentas de clientes. No se puede editar ni borrar." />
      <div className="p-5 pt-3">
        {rows === null ? <Skeleton className="h-16" /> : rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">Aún no hay acciones registradas.</p> : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((r, i) => (
              <li key={i} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between">
                <span><b className="font-medium">{AUDIT_LABEL[r.action] ?? r.action}</b>{r.target_email && <span className="text-muted"> · {r.target_email}</span>}
                  {typeof r.details?.boleta === "string" && <span className="text-muted"> · boleta {r.details.boleta}</span>}</span>
                <span className="text-xs text-muted">{new Date(r.created_at).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" })} · {r.admin_email ?? "sistema"}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
