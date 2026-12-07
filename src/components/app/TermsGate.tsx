"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Alert, Button } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { TERMS_UPDATED_LABEL, TERMS_VERSION } from "@/lib/legal";

/**
 * Bloquea la app hasta que el usuario acepte la versión vigente de los Términos
 * y la Política de privacidad (cubre registros con Google/Apple y cuentas antiguas).
 */
export function TermsGate({ onSignOut }: { onSignOut: () => void }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true); setError(null);
    const { error } = await createClient().rpc("accept_terms", { p_version: TERMS_VERSION });
    setBusy(false);
    if (error) { setError("No pudimos guardar tu aceptación. Inténtalo de nuevo."); return; }
    setDone(true);
    router.refresh();
  }

  if (done) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="terms-title">
      <div className="w-full max-w-md rounded-[18px] border border-line bg-surface p-6 shadow-lift">
        <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent"><ShieldCheck className="size-5" /></span>
        <h2 id="terms-title" className="mt-4 text-lg font-semibold text-ink">Actualizamos nuestros términos</h2>
        <p className="mt-2 text-sm text-ink-2">
          Para seguir usando WORKY necesitamos que leas y aceptes los Términos y la Política de privacidad
          vigentes desde el {TERMS_UPDATED_LABEL}. Ahí explicamos qué datos guardamos, para qué, tus derechos
          y las condiciones del plan.
        </p>
        {error && <div className="mt-4"><Alert tone="negative">{error}</Alert></div>}
        <label className="mt-5 flex items-start gap-2.5 text-sm text-ink-2">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-ink)]" />
          <span>
            Leí y acepto los <Link href="/terminos" target="_blank" className="underline">Términos y condiciones</Link> y la{" "}
            <Link href="/privacidad" target="_blank" className="underline">Política de privacidad</Link>, y declaro ser mayor de 18 años.
          </span>
        </label>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onSignOut}>Salir</Button>
          <Button disabled={!checked} loading={busy} onClick={accept}>Aceptar y continuar</Button>
        </div>
      </div>
    </div>
  );
}
