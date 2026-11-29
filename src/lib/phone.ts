/** Deja solo dígitos y el "+" inicial; vacío si no se ingresó. */
export function normalizePhone(v: string) {
  const t = v.trim();
  if (!t) return "";
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "").slice(0, 15);
}

/** Número para wa.me (solo dígitos). Asume Chile (+56) si viene sin código de país. */
export function whatsappNumber(phone: string | null | undefined) {
  if (!phone) return null;
  let d = phone.replace(/\D/g, "");
  if (!d) return null;
  if (!phone.trim().startsWith("+") && d.length === 9 && d.startsWith("9")) d = "56" + d;
  return d.length >= 8 ? d : null;
}
