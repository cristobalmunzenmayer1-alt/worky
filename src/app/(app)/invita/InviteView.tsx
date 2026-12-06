"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Gift, Share2, UserPlus, Users } from "lucide-react";
import { Alert, Button, Card, CardHeader, PageHeader, Skeleton, Stat } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";

interface Info { code: string; invited: number; subscribed: number; months_earned: number }

export function InviteView() {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    createClient().rpc("my_referrals").then(({ data, error }) => {
      if (error) return setError("No pudimos cargar tu enlace. Recarga la página.");
      const row = (Array.isArray(data) ? data[0] : data) as Info | undefined;
      if (row) setInfo(row); else setError("No encontramos tu perfil.");
    });
  }, []);

  const link = info ? `${origin}/r/${info.code}` : "";
  const message = `Estoy usando WORKY para ordenar mis gastos, presupuesto y ahorros 💸 Pruébalo gratis 7 días con mi enlace: ${link}`;

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setError("No se pudo copiar. Mantén presionado el enlace para copiarlo."); }
  }
  async function share() {
    if (navigator.share) { try { await navigator.share({ title: "WORKY", text: message }); return; } catch { return; } }
    copy();
  }

  return (
    <>
      <PageHeader title="Invita y gana" description="Por cada amigo que se suscriba con tu enlace, ganas 1 mes gratis de WORKY." />
      {error && <div className="mb-6"><Alert tone="negative">{error}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Tu enlace de invitación" description="Compártelo por WhatsApp, Instagram o donde quieras." />
          <div className="space-y-4 p-5">
            {!info ? <Skeleton className="h-12 w-full" /> : (
              <>
                <div className="flex items-center gap-2 rounded-[12px] border border-line bg-canvas p-1.5 pl-3.5">
                  <span className="min-w-0 flex-1 truncate font-mono text-sm text-ink" title={link}>{link}</span>
                  <Button size="sm" variant="secondary" onClick={copy}>
                    {copied ? <><Check className="size-4 text-positive" />Copiado</> : <><Copy className="size-4" />Copiar</>}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#25D366] px-4 text-sm font-medium text-white transition hover:brightness-95">
                    <WhatsAppLogo />Enviar por WhatsApp
                  </a>
                  <Button variant="secondary" onClick={share}><Share2 className="size-4" />Compartir</Button>
                </div>
                <p className="text-xs text-muted">Tu código: <b className="font-mono text-ink">{info.code}</b></p>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Cómo funciona" />
          <ol className="space-y-4 p-5">
            {[
              [UserPlus, "Tu amigo crea su cuenta con tu enlace", "Tiene 7 días de prueba gratis, como todos."],
              [Gift, "Se suscribe y paga su primer mes", "Apenas se aprueba su pago, ganas tu premio."],
              [Check, "Te sumamos 1 mes gratis", "Se agrega al final de tu plan o de tu prueba. Te avisamos dentro de WORKY."],
            ].map(([Icon, title, text], i) => {
              const I = Icon as typeof Gift;
              return (
                <li key={i} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><I className="size-4" /></span>
                  <div><p className="text-sm font-medium text-ink">{title as string}</p><p className="text-sm text-muted">{text as string}</p></div>
                </li>
              );
            })}
          </ol>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Sin límite: 3 amigos suscritos = 3 meses gratis. Cada amigo cuenta una vez.</p>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {!info ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[110px] rounded-[14px]" />) : <>
          <Stat label="Amigos registrados" value={String(info.invited)} icon={Users} hint="Crearon su cuenta con tu enlace" />
          <Stat label="Amigos suscritos" value={String(info.subscribed)} icon={UserPlus} hint="Pagaron al menos un mes" />
          <Stat label="Meses gratis ganados" value={String(info.months_earned)} icon={Gift} tone={info.months_earned > 0 ? "positive" : undefined} hint="Ya sumados a tu plan" />
        </>}
      </div>
    </>
  );
}

function WhatsAppLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.75-.71 2-1.4.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.56.94.95-3.48-.22-.36a9.43 9.43 0 0 1 14.65-11.62 9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.23 9.43-9.43 9.43m8.02-17.45A11.27 11.27 0 0 0 12.05.75C5.8.75.72 5.83.72 12.08c0 2 .52 3.95 1.52 5.66L.62 23.25l5.65-1.48a11.3 11.3 0 0 0 5.77 1.47h.01c6.25 0 11.33-5.08 11.34-11.33 0-3.03-1.18-5.87-3.32-8.01" />
    </svg>
  );
}
