import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cancelPreapproval, syncPreapproval } from "@/lib/mercadopago";

export const runtime = "nodejs";

/** Cancela la suscripción en Mercado Pago y sincroniza el estado que informa el proveedor. */
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const admin = createAdminClient();
  if (!process.env.MERCADOPAGO_ACCESS_TOKEN || !admin) {
    return NextResponse.json({ error: "Los pagos todavía no están habilitados." }, { status: 503 });
  }

  const { data: sub } = await admin.from("subscriptions").select("provider_subscription_id, status").eq("user_id", user.id).maybeSingle();
  if (!sub?.provider_subscription_id || sub.status === "cancelled") {
    return NextResponse.json({ error: "No tienes una suscripción para cancelar." }, { status: 404 });
  }

  try {
    await cancelPreapproval(sub.provider_subscription_id);
    await syncPreapproval(admin, sub.provider_subscription_id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("cancel error", e);
    return NextResponse.json({ error: "No pudimos cancelar la suscripción. Inténtalo de nuevo." }, { status: 502 });
  }
}
