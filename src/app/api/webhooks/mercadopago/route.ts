import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncAuthorizedPayment, syncPreapproval, verifyWebhookSignature } from "@/lib/mercadopago";

export const runtime = "nodejs";

/**
 * Webhook de Mercado Pago.
 * 1. Verifica la firma HMAC (x-signature) con MERCADOPAGO_WEBHOOK_SECRET.
 * 2. No confía en el contenido: vuelve a consultar el recurso a la API de Mercado Pago.
 * 3. Actualiza la suscripción con el estado real informado por el proveedor.
 */
export async function POST(req: Request) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const admin = createAdminClient();
  if (!secret || !admin || !process.env.MERCADOPAGO_ACCESS_TOKEN) {
    return NextResponse.json({ error: "Webhook no configurado" }, { status: 503 });
  }

  const url = new URL(req.url);
  const raw = await req.text();
  let body: { type?: string; topic?: string; action?: string; data?: { id?: string | number } } = {};
  try { body = JSON.parse(raw || "{}"); } catch { /* cuerpo vacío o inválido */ }

  const dataId = url.searchParams.get("data.id") ?? (body.data?.id !== undefined ? String(body.data.id) : null);
  const type = url.searchParams.get("type") ?? body.type ?? url.searchParams.get("topic") ?? body.topic ?? null;

  const valid = verifyWebhookSignature({
    signature: req.headers.get("x-signature"),
    requestId: req.headers.get("x-request-id"),
    dataId,
    secret,
  });
  if (!valid) return NextResponse.json({ error: "Firma inválida" }, { status: 401 });

  await admin.from("payment_events").insert({
    provider: "mercadopago",
    event_type: type,
    resource_id: dataId,
    payload: body as Record<string, unknown>,
  });

  if (!dataId) return NextResponse.json({ ok: true });

  try {
    if (type === "subscription_preapproval" || type === "preapproval") {
      await syncPreapproval(admin, dataId);
    } else if (type === "subscription_authorized_payment" || type === "authorized_payment") {
      await syncAuthorizedPayment(admin, dataId);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("webhook processing error", e);
    // 500 => Mercado Pago reintentará la notificación.
    return NextResponse.json({ error: "Error procesando la notificación" }, { status: 500 });
  }
}
