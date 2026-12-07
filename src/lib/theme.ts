export type ThemePref = "system" | "light" | "dark";
export const THEME_KEY = "worky-theme";
const BG = { light: "#f7f7f5", dark: "#0e0e10" } as const;

export function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch { return "system"; }
}

export function resolvedTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Aplica la preferencia en <html> y en la barra del celular. */
export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", pref);
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  metas.forEach((m) => {
    const media = m.getAttribute("media") || "";
    const color = pref === "system" ? (media.includes("dark") ? BG.dark : BG.light) : BG[pref];
    m.setAttribute("content", color);
  });
}

export function saveTheme(pref: ThemePref) {
  try { if (pref === "system") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, pref); } catch { /* sin almacenamiento */ }
  applyTheme(pref);
  window.dispatchEvent(new CustomEvent("worky-theme", { detail: pref }));
}

/** Se ejecuta antes de pintar la página para que no parpadee en blanco. */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);var c=t==="dark"?"${BG.dark}":"${BG.light}";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c)})}}catch(e){}})();`;
