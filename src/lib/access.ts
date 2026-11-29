import type { Subscription } from "./types";

export type AccessState =
  | { kind: "active"; subscription: Subscription }
  | { kind: "trial"; daysLeft: number; endsAt: string; subscription: Subscription | null }
  | { kind: "locked"; subscription: Subscription | null };

/**
 * Regla de acceso (pura, compartida por middleware y servidor).
 * La suscripción solo cuenta como pagada si su estado fue escrito por el servidor
 * a partir de una confirmación verificada del proveedor de pagos.
 */
export function computeAccess(sub: Subscription | null, userCreatedAt: string, trialDays: number, now = Date.now()): AccessState {
  if (sub) {
    const periodValid = sub.current_period_end ? new Date(sub.current_period_end).getTime() > now : false;
    if (sub.status === "active" || (periodValid && sub.status !== "pending")) {
      return { kind: "active", subscription: sub };
    }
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
export const ALWAYS_ALLOWED = ["/suscripcion", "/configuracion", "/restablecer", "/api/subscription"];
export const isAlwaysAllowed = (p: string) => ALWAYS_ALLOWED.some((x) => p === x || p.startsWith(x + "/"));
