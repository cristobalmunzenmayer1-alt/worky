"use client";
import { useState } from "react";
import { Check, Download, MoreVertical, Share, SquarePlus } from "lucide-react";
import { Alert, Button } from "@/components/ui/primitives";
import { useInstall } from "./useInstall";

/** Botón de instalación (si el navegador lo permite) o pasos para agregar WORKY a la pantalla de inicio. */
const IOS_STEPS = [
  <>Abre WORKY en <b>Safari</b> y toca <b>Compartir</b> <Share className="inline size-4 -translate-y-0.5" /> (abajo en iPhone, arriba en iPad).</>,
  <>Baja y elige <b>Agregar a inicio</b> <SquarePlus className="inline size-4 -translate-y-0.5" />.</>,
  <>Toca <b>Agregar</b>. El ícono de WORKY queda en tu pantalla de inicio y se abre como una app.</>,
];
const ANDROID_STEPS = [
  <>Abre WORKY en <b>Chrome</b> y toca el menú <MoreVertical className="inline size-4 -translate-y-0.5" /> arriba a la derecha.</>,
  <>Elige <b>Instalar aplicación</b> o <b>Agregar a la pantalla principal</b>.</>,
  <>Confirma con <b>Instalar</b>. WORKY aparece junto a tus otras apps.</>,
];

/** allPlatforms: en computador muestra también los pasos para iPhone y Android. */
export function InstallApp({ allPlatforms = false, onInstalled }: { allPlatforms?: boolean; onInstalled?: () => void } = {}) {
  const { ready, platform, installed, iosOtherBrowser, canPrompt, install } = useInstall();
  const [done, setDone] = useState(false);

  if (!ready) return null;
  if (installed || done) {
    return <Alert tone="positive">WORKY ya está instalada en este dispositivo. Ábrela desde su ícono.</Alert>;
  }

  if (allPlatforms && platform === "desktop") {
    return (
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">En iPhone (Safari)</p>
          <Steps steps={IOS_STEPS} />
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">En Android (Chrome)</p>
          <Steps steps={ANDROID_STEPS} />
        </div>
        {canPrompt && (
          <Button variant="secondary" onClick={async () => { const ok = await install(); setDone(ok); if (ok) onInstalled?.(); }}>
            <Download className="size-4" />Instalar también en este computador
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canPrompt && (
        <Button className="w-full sm:w-auto" onClick={async () => { const ok = await install(); setDone(ok); if (ok) onInstalled?.(); }}>
          <Download className="size-4" />Instalar WORKY
        </Button>
      )}

      {platform === "ios" ? (
        <>
          {iosOtherBrowser && (
            <Alert tone="warning">Abre esta página en <b>Safari</b> para poder agregarla a tu pantalla de inicio.</Alert>
          )}
          <Steps steps={IOS_STEPS} />
        </>
      ) : !canPrompt ? (
        <Steps steps={platform === "android" ? ANDROID_STEPS : [
          <>En <b>Chrome</b> o <b>Edge</b>, haz clic en el ícono de instalar <Download className="inline size-4 -translate-y-0.5" /> al final de la barra de direcciones.</>,
          <>O abre el menú del navegador y elige <b>Instalar WORKY</b> (en Chrome: <i>Transmitir, guardar y compartir → Instalar página como app</i>).</>,
          <>En Safari para Mac: menú <b>Archivo → Agregar al Dock</b>.</>,
        ]} />
      ) : null}

      <p className="flex items-start gap-2 text-xs text-muted">
        <Check className="mt-0.5 size-3.5 shrink-0 text-positive" />
        Se abre en pantalla completa como una app, sin barra del navegador, y siempre con tus datos al día. No ocupa espacio ni necesita la App Store.
      </p>
    </div>
  );
}

function Steps({ steps }: { steps: React.ReactNode[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3 text-sm text-ink-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-on-ink">{i + 1}</span>
          <span className="pt-0.5">{s}</span>
        </li>
      ))}
    </ol>
  );
}
