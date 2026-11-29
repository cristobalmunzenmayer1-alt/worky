import "server-only";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SubscriptionStatus } from "./types";
import { PLAN } from "./env";

const API = "https://api.mercadopago.com";

function token() {
  const t = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!t) throw new Error("MERCADOPAGO_ACCESS_TOKEN no configurado");
  return t;
}

async function mp<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body as { message?: string }).message ?? res.statusText;
    throw new Error(`Mercado Pago ${res.status}: ${msg}`);
  }
  return body as T;
}

export interface Preapproval {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled";
  external_reference?: string;
  init_point?: string;
  next_payment_date?: string | null;
  auto_recurring?: { transaction_amount?: number; currency_id?: string };
}

interface AuthorizedPayment {
  id: number | string;
  preapproval_id?: string;
  status?: string;
  debit_date?: string;
  date_created?: string;
  payment?: { id?: number; status?: string };
}

export async function createPreapproval(opts: { userId: string; email: string; backUrl: string }) {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    headers: { "X-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({
      reason: `${PLAN.name} — suscripción mensual`,
      external_reference: opts.userId,
      payer_email: opts.email,
      back_url: opts.backUrl,
      status: "pending",
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: PLAN.price,
        currency_id: PLAN.currency,
      },
    }),
  });
}

export const getPreapproval = (id: string) => mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`);

export const cancelPreapproval = (id: string) =>
  mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ status: "cancelled" }),
  });

const getAuthorizedPayment = (id: string) => mp<AuthorizedPayment>(`/authorized_payments/${encodeURIComponent(id)}`);

function mapStatus(s: Preapproval["status"]): SubscriptionStatus {
  switch (s) {
    case "authorized": return "active";
    case "paused": return "paused";
    case "cancelled": return "cancelled";
    default: return "pending";
  }
}

/**
 * Verifica la firma `x-signature` de Mercado Pago.
 * manifest = `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` firmado con HMAC-SHA256.
 */
export function verifyWebhookSignature(params: {
  signature: string | null;
  requestId: string | null;
  dataId: string | null;
  secret: string;
}): boolean {
  const { signature, requestId, dataId, secret } = params;
  if (!signature) return false;
  const parts = Object.fromEntries(
    signature.split(",").map((p) => {
      const [k, ...v] = p.trim().split("=");
      return [k, v.join("=")];
    }),
  );
  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;

  // Rechaza notificaciones con más de 10 minutos de antigüedad (anti-replay).
  const tsMs = ts.length > 10 ? Number(ts) : Number(ts) * 1000;
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 10 * 60_000) return false;

  let manifest = "";
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;

  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(v1, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Sincroniza una suscripción con el estado REAL informado por la API de Mercado Pago.
 * Es la única vía por la que una suscripción pasa a "active".
 */
export async function syncPreapproval(admin: SupabaseClient, preapprovalId: string, extendFrom?: string) {
  const pre = await getPreapproval(preapprovalId);
  const userId = pre.external_reference;
  if (!userId) throw new Error("Preapproval sin external_reference");

  const amount = pre.auto_recurring?.transaction_amount;
  if (amount !== undefined && Number(amount) !== PLAN.price) {
    throw new Error(`Monto inesperado en la suscripción: ${amount}`);
  }

  const { data: existing } = await admin
    .from("subscriptions")
    .select("user_id, provider_subscription_id, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();

  // Evita que una suscripción antigua pise a una más reciente del mismo usuario.
  if (existing?.provider_subscription_id && existing.provider_subscription_id !== pre.id && pre.status !== "authorized") {
    return;
  }

  let periodEnd: string | null = existing?.current_period_end ?? null;
  if (pre.next_payment_date) {
    periodEnd = laterOf(periodEnd, plusDays(pre.next_payment_date, 3));
  }
  if (extendFrom) {
    periodEnd = laterOf(periodEnd, plusDays(addMonth(extendFrom), 3));
  }

  const { error } = await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      provider: "mercadopago",
      provider_subscription_id: pre.id,
      status: mapStatus(pre.status),
      amount: PLAN.price,
      currency: PLAN.currency,
      current_period_end: periodEnd,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(error.message);
}

/** Procesa un pago recurrente: solo extiende el período si el pago fue aprobado. */
export async function syncAuthorizedPayment(admin: SupabaseClient, paymentId: string) {
  const ap = await getAuthorizedPayment(paymentId);
  if (!ap.preapproval_id) return;
  const approved = ap.payment?.status === "approved";
  await syncPreapproval(admin, ap.preapproval_id, approved ? (ap.debit_date ?? ap.date_created ?? new Date().toISOString()) : undefined);
}

function plusDays(iso: string, n: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString();
}
function addMonth(iso: string) {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}
function laterOf(a: string | null, b: string) {
  if (!a) return b;
  return new Date(a) > new Date(b) ? a : b;
}
