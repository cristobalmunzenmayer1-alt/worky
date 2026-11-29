import type { Subscription } from "./types";

export type AccessState =
  | { kind: "active"; subscription: Subscription }
  | { kind: "trial"; daysLeft: number; endsAt: string; subscription: Subscription | null }
  | { kind: "locked"; subscription: Subscription | null };

/**
 * Regla de acceso (pura, compartida por middleware y servidor).
 * La suscripción solo la puede activar un administrador (función admin_set_access
 * en la base de datos), después de verificar la transferencia bancaria.
 */
export function computeAccess(sub: Subscription | null, userCreatedAt: string, trialDays: number, now = Date.now()): AccessState {
  // Activa solo si el administrador la activó y el período pagado sigue vigente.
  if (sub && sub.status === "active" && (!sub.current_period_end || new Date(sub.current_period_end).getTime() > now)) {
    return { kind: "active", subscription: sub };
  }
  const trialEnd = new Date(userCreatedAt).getTime() + trialDays * 86_400_000;
  if (trialEnd > now) {
    return {
      kind: "trial",
      daysLeft: Math.max(1, Math.ceil((trialEnd - now) / 86_400_000)),
      endsAt: new Date(trialEnd).toISOString(),
      subscription: sub,
    };
  }
  return { kind: "locked", subscription: sub };
}

/** Rutas a las que se puede entrar aunque la suscripción no esté activa. */
export const ALWAYS_ALLOWED = ["/suscripcion", "/configuracion", "/restablecer", "/admin"];
export const isAlwaysAllowed = (p: string) => ALWAYS_ALLOWED.some((x) => p === x || p.startsWith(x + "/"));
