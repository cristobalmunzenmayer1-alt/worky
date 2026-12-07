"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/components/ui/primitives";
import { readTheme, resolvedTheme, saveTheme, type ThemePref } from "@/lib/theme";

function useThemePref() {
  const [pref, setPref] = useState<ThemePref>("system");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => { const p = readTheme(); setPref(p); setDark(resolvedTheme(p) === "dark"); };
    sync();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", sync);
    window.addEventListener("worky-theme", sync);
    return () => { mq.removeEventListener("change", sync); window.removeEventListener("worky-theme", sync); };
  }, []);
  return { pref, dark };
}

/** Botón rápido luna/sol (menú lateral). */
export function ThemeToggle() {
  const { dark } = useThemePref();
  const label = dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
  return (
    <button type="button" onClick={() => saveTheme(dark ? "light" : "dark")} aria-label={label} title={label}
      className="rounded-lg p-2 text-muted transition hover:bg-ink/[0.05] hover:text-ink">
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

const OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Automático", icon: Monitor },
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
];

/** Selector de tres opciones (Configuración → Apariencia). */
export function ThemePicker() {
  const { pref } = useThemePref();
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Apariencia">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button key={value} type="button" role="radio" aria-checked={pref === value} onClick={() => saveTheme(value)}
          className={cn("flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-sm transition",
            pref === value ? "border-ink bg-ink/[0.04] font-medium text-ink" : "border-line text-ink-2 hover:border-line-strong")}>
          <Icon className="size-5" />{label}
        </button>
      ))}
    </div>
  );
}
