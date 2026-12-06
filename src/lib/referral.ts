/** Código de invitación guardado en el navegador hasta que la cuenta queda creada. */
export const REF_KEY = "worky:ref";

/** Normaliza un código (6 letras/números, mayúsculas). Devuelve null si no es válido. */
export function cleanRef(v: string | null | undefined): string | null {
  const c = (v ?? "").trim().toUpperCase();
  return /^[A-Z0-9]{4,12}$/.test(c) ? c : null;
}
