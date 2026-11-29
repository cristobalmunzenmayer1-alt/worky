"use client";
import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, authErrorMessage } from "../AuthCard";

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/restablecer`,
    });
    setLoading(false);
    if (error) {
      setError(/sending|smtp|email/i.test(error.message)
        ? "No pudimos enviarte el correo en este momento. Escríbenos y te daremos una contraseña temporal para que vuelvas a entrar."
        : authErrorMessage(error.message));
      return;
    }
    setSent(true);
  }

  return (
    <AuthCard title="Recuperar contraseña" subtitle="Te enviaremos un enlace para crear una nueva."
      footer={<Link href="/login" className="font-medium text-ink hover:underline">Volver a iniciar sesión</Link>}>
      {sent ? (
        <Alert tone="positive">Si existe una cuenta con <b>{email}</b>, recibirás un correo con el enlace en unos minutos.</Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <Alert tone="negative">{error}</Alert>}
          <Field label="Correo electrónico">
            <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" />
          </Field>
          <Button type="submit" className="w-full" loading={loading}>Enviar enlace</Button>
          <p className="text-center text-xs text-muted">¿No te llega el correo? Revisa spam o escríbenos y te daremos una contraseña temporal.</p>
        </form>
      )}
    </AuthCard>
  );
}
