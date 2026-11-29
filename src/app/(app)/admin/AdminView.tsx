"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, KeyRound, Mail, MessageCircle, Search, Trash2, Users, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Skeleton, Stat } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { dayLabel, fullDateLabel, toISODate } from "@/lib/dates";
import { money } from "@/lib/format";
import { PLAN_PRICE } from "@/lib/plan";
import { whatsappNumber } from "@/lib/phone";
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

/** Mensaje de recordatorio listo para enviar. */
function reminderText(c: AdminClient, bank: BankDetails | null, appUrl: string) {
  const name = c.full_name?.split(" ")[0] || "";
  const due = c.due_at ? fullDateLabel(toISODate(new Date(c.due_at))) : "";
  const overdue = c.state === "expired";
  const lines = [
    `Hola${name ? ` ${name}` : ""}, te escribimos de WORKY.`,
    overdue
      ? `Tu plan WORKY PRO venció${due ? ` el ${due}` : ""}. Para recuperar tu acceso, transfiere ${money(PLAN_PRICE)}.`
      : `Tu ${c.state === "trial" ? "prueba gratuita" : "plan WORKY PRO"} vence${due ? ` el ${due}` : " pronto"}. Para seguir usando WORKY, transfiere ${money(PLAN_PRICE)}.`,
  ];
  if (bank?.account_number) {
    lines.push("", `Banco: ${bank.bank}`, `${bank.account_type}: ${bank.account_number}`, `Titular: ${bank.holder_name}`, `RUT: ${bank.holder_rut}`);
  }
  lines.push("", `Después avísanos desde la app: ${appUrl}/suscripcion`, "", "¡Gracias!");
  return lines.join("\n");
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
  const [tempPass, setTempPass] = useState<{ client: AdminClient; password: string } | null>(null);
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
  const review = (id: string, approve: boolean) =>
    act(`r-${id}`, () => createClient().rpc("admin_review_payment", { p_report: id, p_approve: approve }));
  const setAccess = (c: AdminClient, action: "activate" | "deactivate") => {
    if (action === "deactivate" && !confirm(`¿Desactivar a ${c.full_name || c.email}? Perderá el acceso de inmediato.`)) return;
    return act(`${action}-${c.user_id}`, () => createClient().rpc("admin_set_access", { p_user: c.user_id, p_action: action, p_months: 1 }));
  };

  const clientsTotal = Object.entries(counts).filter(([k]) => k !== "admin" && k !== "due_soon").reduce((a, [, v]) => a + v, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeader title="Clientes" description="Revisa transferencias, recuerda pagos y administra el acceso de cada cliente." />
      {error && <div className="mb-4"><Alert tone="negative">{error}</Alert></div>}
      {notice && <div className="mb-4"><Alert tone="positive">{notice}</Alert></div>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[110px] rounded-[14px]" />) : <>
          <Stat label="Clientes" value={String(clientsTotal)} />
          <Stat label="Activos" value={String(counts.active ?? 0)} tone="positive" />
          <Stat label="En prueba" value={String(counts.trial ?? 0)} />
          <Stat label="Por vencer (5 días)" value={String(counts.due_soon ?? 0)} hint={(counts.due_soon ?? 0) > 0 ? <button className="underline" onClick={() => { setFilter("due_soon"); setPage(0); }}>Ver y recordar</button> : undefined} />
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
                  <div className="flex shrink-0 gap-2">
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
                const remind = !c.is_admin && (st === "expired" || ((st === "active" || st === "trial") && c.due_at && new Date(c.due_at).getTime() - now <= 5 * 86_400_000));
                const text = remind ? reminderText(c, bank, appUrl) : "";
                const wa = whatsappNumber(c.phone);
                return (
                  <li key={c.user_id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{c.full_name || "Sin nombre"}</span>
                        <Badge tone={STATE_LABEL[st].tone}>{STATE_LABEL[st].label}</Badge>
                        {c.pending_reports > 0 && <Badge tone="warning">Pago por revisar</Badge>}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted">
                        {c.email}{c.phone ? ` · ${c.phone}` : ""} · registrado el {dayLabel(toISODate(new Date(c.created_at)))}
                        {dueText(c, now) && ` · ${dueText(c, now)}`}
                        {Number(c.total_approved) > 0 && ` · pagado en total ${money(c.total_approved)}`}
                      </div>
                    </div>
                    {!c.is_admin && (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {remind && (
                          <a href={`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent("Recordatorio de pago WORKY")}&body=${encodeURIComponent(text)}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line-strong bg-surface px-3 text-[13px] font-medium shadow-soft hover:bg-canvas">
                            <Mail className="size-3.5" />Recordar
                          </a>
                        )}
                        {remind && wa && (
                          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line-strong bg-surface px-3 text-[13px] font-medium text-positive shadow-soft hover:bg-positive-soft">
                            <MessageCircle className="size-3.5" />WhatsApp
                          </a>
                        )}
                        <Button size="sm" variant="secondary" loading={busy === `activate-${c.user_id}`} onClick={() => setAccess(c, "activate")}>
                          {st === "active" ? "Sumar 1 mes" : "Activar 1 mes"}
                        </Button>
                        {st !== "disabled" && (
                          <Button size="sm" variant="danger" loading={busy === `deactivate-${c.user_id}`} onClick={() => setAccess(c, "deactivate")}>Desactivar</Button>
                        )}
                        <Button size="sm" variant="ghost" loading={busy === `pw-${c.user_id}`} title="Generar contraseña temporal" aria-label={`Contraseña temporal para ${c.email}`}
                          onClick={async () => {
                            if (!confirm(`¿Generar una contraseña temporal para ${c.full_name || c.email}? Su contraseña actual dejará de funcionar.`)) return;
                            setBusy(`pw-${c.user_id}`); setError(null);
                            const { data, error } = await createClient().rpc("admin_reset_password", { p_user: c.user_id });
                            setBusy(null);
                            if (error) setError(error.message); else setTempPass({ client: c, password: String(data) });
                          }}>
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

      <Modal open={!!tempPass} onClose={() => setTempPass(null)} title="Contraseña temporal" description={tempPass?.client.email}>
        {tempPass && <TempPassword client={tempPass.client} password={tempPass.password} appUrl={appUrl} onClose={() => setTempPass(null)} />}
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

function TempPassword({ client, password, appUrl, onClose }: { client: AdminClient; password: string; appUrl: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const name = client.full_name?.split(" ")[0] || "";
  const text = [
    `Hola${name ? ` ${name}` : ""}, te escribimos de WORKY.`,
    `Tu nueva contraseña temporal es: ${password}`,
    `Ingresa en ${appUrl}/login y luego cámbiala en Configuración > Contraseña.`,
  ].join("\n");
  const wa = whatsappNumber(client.phone);
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">La contraseña anterior ya no funciona. Envíale esta al cliente; podrá cambiarla en Configuración.</p>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
        <code className="text-lg font-semibold tracking-wider">{password}</code>
        <button type="button" aria-label="Copiar contraseña" className="rounded-lg p-2 text-muted hover:bg-black/[0.05] hover:text-ink"
          onClick={async () => { try { await navigator.clipboard.writeText(password); setCopied(true); } catch { /* sin portapapeles */ } }}>
          {copied ? <Check className="size-4 text-positive" /> : <Copy className="size-4" />}
        </button>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <a href={`mailto:${encodeURIComponent(client.email)}?subject=${encodeURIComponent("Tu contraseña temporal de WORKY")}&body=${encodeURIComponent(text)}`}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-4 text-sm font-medium shadow-soft hover:bg-canvas"><Mail className="size-4" />Enviar por correo</a>
        {wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-4 text-sm font-medium text-positive shadow-soft hover:bg-positive-soft"><MessageCircle className="size-4" />WhatsApp</a>}
        <Button onClick={onClose}>Listo</Button>
      </div>
    </div>
  );
}
