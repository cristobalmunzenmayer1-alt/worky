"use client";
import { useEffect, useState } from "react";
import { Alert, Spinner } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";

type Provider = "google" | "apple";

/**
 * Botones "Continuar con Google / Apple". Cada uno aparece solo si el proveedor
 * está activado en Supabase (Authentication → Providers), así nunca se muestra
 * un botón que no funciona.
 */
export function OAuthButtons({ next = "/dashboard" }: { next?: string }) {
  const [enabled, setEnabled] = useState<Record<Provider, boolean>>({ google: false, apple: false });
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    let alive = true;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => { if (alive && s?.external) setEnabled({ google: !!s.external.google, apple: !!s.external.apple }); })
      .catch(() => { /* sin botones sociales */ });
    return () => { alive = false; };
  }, []);

  async function go(provider: Provider) {
    setBusy(provider);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) { setError("No pudimos conectar. Inténtalo de nuevo o usa tu correo."); setBusy(null); }
  }

  if (!enabled.google && !enabled.apple) return null;

  return (
    <div className="space-y-3">
      {error && <Alert tone="negative">{error}</Alert>}
      {enabled.apple && (
        <button type="button" onClick={() => go("apple")} disabled={!!busy}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] bg-black text-[15px] font-medium text-white transition hover:bg-black/85 active:scale-[0.98] disabled:opacity-60">
          {busy === "apple" ? <Spinner className="size-4" /> : <AppleLogo />}Continuar con Apple
        </button>
      )}
      {enabled.google && (
        <button type="button" onClick={() => go("google")} disabled={!!busy}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-line-strong bg-white text-[15px] font-medium text-[#1f1f1f] transition hover:bg-black/[0.03] active:scale-[0.98] disabled:opacity-60">
          {busy === "google" ? <Spinner className="size-4" /> : <GoogleLogo />}Continuar con Google
        </button>
      )}
      <div className="flex items-center gap-3 py-1 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />o con tu correo<span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}

function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] -translate-y-px" fill="currentColor" aria-hidden>
      <path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.83.86-3.59 2.17-1.53 2.66-.39 6.6 1.1 8.75.73 1.05 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.3-.88-2.3-3.51ZM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22Z" />
    </svg>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.53 5.53 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77Z" />
    </svg>
  );
}
