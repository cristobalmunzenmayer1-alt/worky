"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, authErrorMessage } from "../AuthCard";
import { normalizePhone } from "@/lib/phone";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }
    setLoading(true);
    setError(null);
    const { data, error } = await createClient().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim(), phone: normalizePhone(phone) },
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
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Alert tone="negative">{error}</Alert>}
        <Field label="Nombre">
          <Input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" maxLength={80} />
        </Field>
        <Field label="Correo electrónico">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" />
        </Field>
        <Field label="Teléfono (opcional)" hint="Para avisarte por WhatsApp cuando se acerque tu fecha de pago.">
          <Input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+56 9 1234 5678" maxLength={20} />
        </Field>
        <Field label="Contraseña" hint="Mínimo 8 caracteres.">
          <Input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" loading={loading}>Crear cuenta</Button>
        <p className="text-center text-xs text-muted">
          Incluye prueba gratuita. Luego, WORKY PRO a $9.999 CLP/mes. Al crear tu cuenta aceptas los{" "}
          <Link href="/terminos" className="underline">Términos</Link> y la <Link href="/privacidad" className="underline">Política de privacidad</Link>.
        </p>
      </form>
    </AuthCard>
  );
}

