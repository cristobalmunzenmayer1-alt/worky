"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, authErrorMessage } from "../AuthCard";
import { OAuthButtons } from "../OAuthButtons";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "El enlace no es válido o expiró. Inténtalo de nuevo." : null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError(authErrorMessage(error.message));
      setLoading(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <AuthCard title="Bienvenido de vuelta" subtitle="Ingresa a tu cuenta de WORKY."
      footer={<>¿No tienes cuenta? <Link href="/registro" className="font-medium text-ink hover:underline">Crear cuenta</Link></>}>
      <OAuthButtons next={next} />
      <form onSubmit={onSubmit} className="mt-3 space-y-4">
        {error && <Alert tone="negative">{error}</Alert>}
        {params.get("restablecida") && <Alert tone="positive">Contraseña actualizada. Ya puedes ingresar.</Alert>}
        <Field label="Correo electrónico">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" />
        </Field>
        <Field label="Contraseña">
          <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <div className="flex justify-end">
          <Link href="/recuperar" className="text-[13px] text-muted hover:text-ink">¿Olvidaste tu contraseña?</Link>
        </div>
        <Button type="submit" className="w-full" loading={loading}>Iniciar sesión</Button>
      </form>
    </AuthCard>
  );
}

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}
