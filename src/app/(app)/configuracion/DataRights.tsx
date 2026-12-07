"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Download, Send, Trash2 } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/supabase/fetch-all";

/** Tablas con datos del cliente (RLS asegura que solo lee los suyos). */
const EXPORT_TABLES = [
  "profiles", "expenses", "incomes", "budgets", "savings_goals", "savings_contributions",
  "events", "goals", "habits", "habit_logs", "tasks", "subscriptions",
  "payment_reports", "client_messages", "privacy_requests",
] as const;

export const PRIVACY_KINDS: Record<string, string> = {
  acceso: "Acceso: saber qué datos tienen de mí",
  rectificacion: "Rectificación: corregir un dato",
  supresion: "Supresión: borrar datos",
  oposicion: "Oposición a un tratamiento",
  portabilidad: "Portabilidad de mis datos",
  bloqueo: "Bloqueo temporal de un tratamiento",
  reclamo: "Reclamo sobre el servicio o mis datos",
  otro: "Otra consulta",
};

type Request = { id: string; kind: string; message: string; status: "pendiente" | "respondida"; response: string | null; created_at: string };

export function DataRights({ email }: { email: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [kind, setKind] = useState("acceso");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [requests, setRequests] = useState<Request[]>([]);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const load = useCallback(async () => {
    const { data } = await createClient().from("privacy_requests")
      .select("id, kind, message, status, response, created_at").order("created_at", { ascending: false }).limit(20);
    setRequests((data as Request[]) ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function exportData() {
    setExporting(true); setMsg(null);
    try {
      const sb = createClient();
      const out: Record<string, unknown> = { exportado_el: new Date().toISOString(), cuenta: email };
      for (const t of EXPORT_TABLES) out[t] = await fetchAll(sb, t);
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `worky-mis-datos-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg({ tone: "positive", text: "Descargamos una copia de todos tus datos en formato JSON." });
    } catch {
      setMsg({ tone: "negative", text: "No pudimos generar la descarga. Inténtalo de nuevo." });
    } finally { setExporting(false); }
  }

  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 5) return setMsg({ tone: "negative", text: "Cuéntanos brevemente qué necesitas." });
    setSending(true); setMsg(null);
    const { error } = await createClient().from("privacy_requests").insert({ kind, message: text.trim() });
    setSending(false);
    if (error) return setMsg({ tone: "negative", text: "No pudimos enviar tu solicitud. Inténtalo de nuevo." });
    setText("");
    setMsg({ tone: "positive", text: "Recibimos tu solicitud. Te responderemos dentro de 30 días corridos como máximo." });
    await load();
  }

  async function deleteAccount() {
    if (confirmEmail.trim().toLowerCase() !== email.toLowerCase()) return setMsg({ tone: "negative", text: "El correo no coincide con el de tu cuenta." });
    if (!confirm("Esto borra tu cuenta y TODOS tus datos para siempre. ¿Continuar?")) return;
    setDeleting(true); setMsg(null);
    const sb = createClient();
    const { error } = await sb.rpc("delete_my_account", { p_confirm_email: confirmEmail.trim() });
    if (error) { setDeleting(false); return setMsg({ tone: "negative", text: error.message.includes("administrador") ? error.message : "No pudimos eliminar tu cuenta. Escríbenos y lo haremos por ti." }); }
    await sb.auth.signOut();
    router.replace("/?cuenta=eliminada");
    router.refresh();
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader title="Tus datos y privacidad" description="Ejerce tus derechos sobre tus datos personales (Ley 19.628 / 21.719)." />
      <div className="space-y-6 p-5">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            <p className="font-medium text-ink">Descargar mis datos</p>
            <p className="text-muted">Una copia completa de todo lo que guardas en WORKY, en formato JSON (portabilidad).</p>
          </div>
          <Button variant="secondary" loading={exporting} onClick={exportData}><Download className="size-4" />Descargar</Button>
        </section>

        <section className="border-t border-line pt-6">
          <p className="text-sm font-medium text-ink">Solicitud o reclamo</p>
          <p className="text-sm text-muted">Acceso, rectificación, supresión, oposición, portabilidad, bloqueo o cualquier reclamo. Respondemos en máximo 30 días.</p>
          <form onSubmit={sendRequest} className="mt-3 space-y-3">
            <Field label="Tipo de solicitud">
              <Select value={kind} onChange={(e) => setKind(e.target.value)}>
                {Object.entries(PRIVACY_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Detalle">
              <Textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Cuéntanos qué necesitas" />
            </Field>
            <Button type="submit" loading={sending}><Send className="size-4" />Enviar solicitud</Button>
          </form>
          {requests.length > 0 && (
            <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
              {requests.map((r) => (
                <li key={r.id} className="p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{PRIVACY_KINDS[r.kind]?.split(":")[0] ?? r.kind}</span>
                    <Badge tone={r.status === "respondida" ? "positive" : "warning"}>{r.status === "respondida" ? "Respondida" : "Pendiente"}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">{new Date(r.created_at).toLocaleDateString("es-CL")} · {r.message}</p>
                  {r.response && <p className="mt-2 rounded-lg bg-canvas p-2 text-[13px] text-ink-2"><b>Respuesta:</b> {r.response}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-t border-line pt-6">
          <p className="text-sm font-medium text-negative">Eliminar mi cuenta</p>
          <p className="text-sm text-muted">
            Borra tu cuenta y todos tus datos de forma permanente. Te recomendamos descargar tus datos antes.
            Solo conservamos un registro mínimo de que la cuenta se eliminó (correo y fecha). Las boletas ya emitidas quedan en el SII, como exige la ley tributaria.
            Ver la <Link href="/privacidad" className="underline">Política de privacidad</Link>.
          </p>
          {!showDelete ? (
            <Button variant="secondary" className="mt-3" onClick={() => setShowDelete(true)}><Trash2 className="size-4" />Quiero eliminar mi cuenta</Button>
          ) : (
            <div className="mt-3 space-y-3">
              <Field label={`Escribe tu correo (${email}) para confirmar`}>
                <Input type="email" value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} autoComplete="off" />
              </Field>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => { setShowDelete(false); setConfirmEmail(""); }}>Cancelar</Button>
                <Button variant="danger" loading={deleting} onClick={deleteAccount}><Trash2 className="size-4" />Eliminar definitivamente</Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Card>
  );
}
