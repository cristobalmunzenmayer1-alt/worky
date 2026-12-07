"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CircleCheck, CircleDashed, LogOut } from "lucide-react";
import { Alert, Button, Card, CardHeader, Field, Input, PageHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { loadDemoData, removeDemoData } from "@/lib/demo";
import { InstallApp } from "@/components/pwa/InstallApp";
import { DataRights } from "./DataRights";
import { ThemePicker } from "@/components/theme/ThemeControls";

interface Status { supabase: boolean }

export function SettingsView({ email, fullName, userId, status, isAdmin }: { email: string; fullName: string; userId: string; status: Status; isAdmin: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(fullName);
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");

  async function run(key: string, fn: () => Promise<void>, ok: string) {
    setBusy(key); setMsg(null);
    try { await fn(); setMsg({ tone: "positive", text: ok }); router.refresh(); }
    catch (e) { setMsg({ tone: "negative", text: (e as Error).message }); }
    finally { setBusy(null); }
  }

  const integrations = [
    { label: "Base de datos y autenticación (Supabase)", ok: status.supabase },
  ];

  return (
    <>
      <PageHeader title="Configuración" description="Tu perfil, seguridad y preferencias." />
      {msg && <div className="mb-6"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Perfil" />
          <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); void run("profile", async () => {
            const { error } = await createClient().from("profiles").update({ full_name: name.trim(), updated_at: new Date().toISOString() }).eq("id", userId);
            if (error) throw new Error(error.message);
          }, "Perfil actualizado."); }}>
            <Field label="Nombre"><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Correo electrónico"><Input value={email} disabled /></Field>
            <Field label="Moneda"><Input value="Peso chileno (CLP)" disabled /></Field>
            <Button type="submit" loading={busy === "profile"}>Guardar</Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Contraseña" />
          <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault();
            if (pw.length < 8) { setMsg({ tone: "negative", text: "La contraseña debe tener al menos 8 caracteres." }); return; }
            if (pw !== pw2) { setMsg({ tone: "negative", text: "Las contraseñas no coinciden." }); return; }
            void run("pw", async () => { const { error } = await createClient().auth.updateUser({ password: pw }); if (error) throw new Error(error.message); setPw(""); setPw2(""); }, "Contraseña actualizada.");
          }}>
            <Field label="Nueva contraseña"><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
            <Field label="Repite la contraseña"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
            <Button type="submit" loading={busy === "pw"} disabled={!pw}>Cambiar contraseña</Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Datos de demostración" description="Para explorar WORKY sin ingresar tus datos." />
          <div className="space-y-4 p-5 text-sm text-ink-2">
            <p>Se agregan movimientos, metas, eventos, objetivos, hábitos y tareas de ejemplo marcados con <b>[Demo]</b>. Puedes borrarlos cuando quieras; tus datos reales no se tocan. Los presupuestos no se incluyen.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" loading={busy === "demo"} onClick={() => run("demo", loadDemoData, "Datos de demostración cargados.")}>Cargar demostración</Button>
              <Button variant="danger" loading={busy === "undemo"} onClick={() => { if (confirm("¿Eliminar todos los registros marcados como [Demo]?")) void run("undemo", removeDemoData, "Datos de demostración eliminados."); }}>Eliminar demostración</Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Apariencia" description="Automático sigue la configuración de tu celular o computador." />
          <div className="p-5"><ThemePicker /></div>
        </Card>

        <Card>
          <CardHeader title="App en tu celular" description="Agrega WORKY a tu pantalla de inicio y ábrela con un toque." />
          <div className="p-5"><InstallApp /></div>
        </Card>

        {isAdmin && (
        <Card>
          <CardHeader title="Integraciones" description="Estado de los servicios conectados." />
          <ul className="space-y-2.5 p-5">
            {integrations.map((i) => (
              <li key={i.label} className="flex items-center gap-2.5 text-sm">
                {i.ok ? <CircleCheck className="size-4 text-positive" /> : <CircleDashed className="size-4 text-faint" />}
                <span className={i.ok ? "text-ink" : "text-muted"}>{i.label}</span>
                <span className="ml-auto text-xs text-muted">{i.ok ? "Conectado" : "Pendiente"}</span>
              </li>
            ))}
          </ul>
        </Card>
        )}

        {!isAdmin && <DataRights email={email} />}
      </div>

      <div className="mt-8">
        <Button variant="secondary" onClick={async () => { await createClient().auth.signOut(); router.replace("/login"); router.refresh(); }}>
          <LogOut className="size-4" />Cerrar sesión
        </Button>
      </div>
    </>
  );
}
