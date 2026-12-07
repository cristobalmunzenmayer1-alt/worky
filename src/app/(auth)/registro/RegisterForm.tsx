"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Gift, MailCheck } from "lucide-react";
import { REF_KEY, cleanRef } from "@/lib/referral";
import { TERMS_VERSION } from "@/lib/legal";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, authErrorMessage } from "../AuthCard";
import { OAuthButtons } from "../OAuthButtons";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);

  // ?ref=CODIGO viene del enlace de invitación. Se guarda también para Google/Apple.
  useEffect(() => {
    const fromUrl = cleanRef(new URLSearchParams(window.location.search).get("ref"));
    let code = fromUrl;
    try {
      if (fromUrl) localStorage.setItem(REF_KEY, fromUrl);
      else code = cleanRef(localStorage.getItem(REF_KEY));
    } catch { /* sin almacenamiento */ }
    setRefCode(code);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }
    if (!accepted) { setError("Para crear tu cuenta debes aceptar los Términos y la Política de privacidad."); return; }
    setLoading(true);
    setError(null);
    const { data, error } = await createClient().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim(), terms_version: TERMS_VERSION, ...(refCode ? { ref: refCode } : {}) },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });
    setLoading(false);
    if (error) { setError(authErrorMessage(error.message)); return; }
    if (data.session) { router.replace("/dashboard"); router.refresh(); return; }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthCard title="Revisa tu correo" subtitle={`Enviamos un enlace de confirmación a ${email}.`}
        footer={<Link href="/login" className="font-medium text-ink hover:underline">Volver a iniciar sesión</Link>}>
        <div className="flex items-start gap-3 text-sm text-ink-2">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-positive" />
          <p>Abre el enlace para activar tu cuenta. Si no lo ves, revisa la carpeta de spam.</p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Crea tu cuenta" subtitle="Empieza a ordenar tu vida y tus finanzas."
      footer={<>¿Ya tienes cuenta? <Link href="/login" className="font-medium text-ink hover:underline">Iniciar sesión</Link></>}>
      {refCode && (
        <div className="mb-4 flex items-center gap-2.5 rounded-[10px] bg-accent-soft px-3.5 py-2.5 text-sm text-ink">
          <Gift className="size-4 shrink-0 text-accent" />
          <span>Te invitó un amigo. ¡Bienvenido a WORKY!</span>
        </div>
      )}
      <OAuthButtons />
      <form onSubmit={onSubmit} className="mt-3 space-y-4">
        {error && <Alert tone="negative">{error}</Alert>}
        <Field label="Nombre">
          <Input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" maxLength={80} />
        </Field>
        <Field label="Correo electrónico">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" />
        </Field>
        <Field label="Contraseña" hint="Mínimo 8 caracteres.">
          <Input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-ink-2">
          <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-ink)]" aria-label="Acepto los términos y la política de privacidad" />
          <span>
            Acepto los <Link href="/terminos" target="_blank" className="underline">Términos y condiciones</Link> y la{" "}
            <Link href="/privacidad" target="_blank" className="underline">Política de privacidad</Link>, y declaro ser mayor de 18 años.
          </span>
        </label>
        <Button type="submit" className="w-full" loading={loading}>Crear cuenta</Button>
        <p className="text-center text-xs text-muted">
          Incluye 7 días de prueba gratis, sin tarjeta. Luego, WORKY PRO a $9.999 CLP/mes (IVA incluido), solo si decides pagar.
        </p>
      </form>
    </AuthCard>
  );
}

