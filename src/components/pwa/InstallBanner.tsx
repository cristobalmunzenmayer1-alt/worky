"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useInstall } from "./useInstall";

const KEY = "worky:install-banner-hidden";

/** Aviso discreto en el celular para agregar WORKY a la pantalla de inicio. Se puede cerrar. */
export function InstallBanner() {
  const { ready, platform, installed, canPrompt, install } = useInstall();
  const pathname = usePathname();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try { setHidden(localStorage.getItem(KEY) === "1"); } catch { setHidden(false); }
  }, []);

  if (!ready || installed || hidden || platform === "desktop" || pathname === "/configuracion") return null;

  function close() {
    setHidden(true);
    try { localStorage.setItem(KEY, "1"); } catch { /* sin almacenamiento */ }
  }

  return (
    <div className="mb-6 flex items-center gap-3 rounded-[14px] border border-line bg-surface p-3 pr-2 shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon-192.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-[10px]" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">Instala WORKY en tu celular</p>
        <p className="text-xs text-muted">Ábrela desde tu pantalla de inicio, como una app.</p>
      </div>
      {canPrompt ? (
        <button type="button" onClick={async () => { if (await install()) close(); }}
          className="h-8 shrink-0 rounded-[9px] bg-ink px-3 text-[13px] font-medium text-on-ink">Instalar</button>
      ) : (
        <Link href="/instalar" className="grid h-8 shrink-0 place-items-center rounded-[9px] bg-ink px-3 text-[13px] font-medium text-on-ink">Ver cómo</Link>
      )}
      <button type="button" onClick={close} aria-label="Cerrar" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/[0.04]">
        <X className="size-4" />
      </button>
    </div>
  );
}
