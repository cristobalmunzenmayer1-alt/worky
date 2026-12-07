/** Versión vigente de Términos + Privacidad. Al cambiarla, todos deben aceptar de nuevo. */
export const TERMS_VERSION = "2026-12-07";
export const TERMS_UPDATED_LABEL = "7 de diciembre de 2026";

/** Datos del responsable (se configuran en Vercel; si faltan, no se muestran). */
export function legalIdentity() {
  return {
    name: process.env.NEXT_PUBLIC_LEGAL_NAME || "",
    rut: process.env.NEXT_PUBLIC_LEGAL_RUT || "",
    address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS || "",
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  };
}
