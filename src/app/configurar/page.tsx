import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, CircleDashed } from "lucide-react";
import { Logo } from "@/components/Logo";
import { integrationStatus } from "@/lib/env";

export const metadata: Metadata = { title: "Configuración pendiente" };
export const dynamic = "force-dynamic";

export default function SetupPage() {
  const s = integrationStatus();
  const items = [
    { ok: s.supabase, name: "Supabase (obligatorio)", vars: "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY" },
    { ok: s.serviceRole, name: "Supabase service role (suscripciones)", vars: "SUPABASE_SERVICE_ROLE_KEY" },
    { ok: s.ai, name: "WORKY AI", vars: "ANTHROPIC_API_KEY" },
    { ok: s.payments && s.webhookSecret, name: "Mercado Pago", vars: "MERCADOPAGO_ACCESS_TOKEN, MERCADOPAGO_WEBHOOK_SECRET" },
  ];
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <Logo />
      <h1 className="mt-10 text-2xl font-semibold tracking-tight">Estado de configuración</h1>
      <p className="mt-2 text-muted">WORKY necesita algunas variables de entorno en el servidor. Ningún valor secreto se muestra aquí.</p>
      <ul className="mt-8 divide-y divide-line rounded-2xl border border-line bg-surface">
        {items.map((i) => (
          <li key={i.name} className="flex items-start gap-3 px-5 py-4">
            {i.ok ? <CircleCheck className="mt-0.5 size-5 text-positive" /> : <CircleDashed className="mt-0.5 size-5 text-faint" />}
            <div>
              <div className="font-medium">{i.name}</div>
              <code className="text-xs text-muted">{i.vars}</code>
            </div>
            <span className="ml-auto text-xs text-muted">{i.ok ? "Listo" : "Pendiente"}</span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">Revisa el README del repositorio para las instrucciones completas. <Link href="/" className="underline">Volver al inicio</Link></p>
    </div>
  );
}
