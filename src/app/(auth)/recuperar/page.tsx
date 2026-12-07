import type { Metadata } from "next";
import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { AuthCard } from "../AuthCard";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
  const body = [
    "Hola, olvidé mi contraseña de WORKY.",
    "",
    "Mi nueva contraseña quiero que sea: (escríbela aquí, mínimo 8 caracteres)",
    "",
    "Te escribo desde el mismo correo de mi cuenta WORKY.",
  ].join("\n");
  const mailto = contact
    ? `mailto:${contact}?subject=${encodeURIComponent("Cambio de contraseña WORKY")}&body=${encodeURIComponent(body)}`
    : null;

  return (
    <AuthCard title="¿Olvidaste tu contraseña?" subtitle="Te ayudamos a recuperar tu acceso."
      footer={<Link href="/login" className="font-medium text-ink hover:underline">Volver a iniciar sesión</Link>}>
      <ol className="space-y-4 text-sm text-ink-2">
        <li className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-on-ink">1</span>
          <span>
            Envía un correo{contact ? <> a <b className="break-all text-ink">{contact}</b></> : " al equipo de WORKY"} desde el{" "}
            <b className="text-ink">mismo correo con el que creaste tu cuenta</b>.
          </span>
        </li>
        <li className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-on-ink">2</span>
          <span>En el mensaje, escribe cuál quieres que sea tu <b className="text-ink">nueva contraseña</b> (mínimo 8 caracteres).</span>
        </li>
        <li className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-on-ink">3</span>
          <span>Te responderemos cuando esté lista y podrás ingresar con ella.</span>
        </li>
      </ol>

      {mailto && (
        <a href={mailto} className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-ink text-sm font-medium text-on-ink shadow-soft transition hover:bg-ink/90">
          <Mail className="size-4" />Escribir el correo
        </a>
      )}

      <div className="mt-6 flex gap-2.5 rounded-xl border border-line bg-canvas p-3 text-xs text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <span>Por tu seguridad, solo atendemos solicitudes enviadas desde el correo de la cuenta. Cuando vuelvas a entrar, te recomendamos cambiarla de nuevo en Configuración → Contraseña.</span>
      </div>
    </AuthCard>
  );
}
