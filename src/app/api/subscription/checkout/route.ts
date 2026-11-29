import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPreapproval } from "@/lib/mercadopago";
import { publicEnv } from "@/lib/env";

export const runtime = "nodejs";

/**
 * Crea una suscripción en Mercado Pago y devuelve la URL de pago.
 * NO activa nada: la activación llega solo por webhook verificado.
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const admin = createAdminClient();
  if (!process.env.MERCADOPAGO_ACCESS_TOKEN || !admin) {
    return NextResponse.json({ error: "Los pagos todavía no están habilitados.", code: "not_configured" }, { status: 503 });
  }

  const { data: existing } = await admin.from("subscriptions").select("status, current_period_end").eq("user_id", user.id).maybeSingle();
  if (existing?.status === "active") {
    return NextResponse.json({ error: "Ya tienes una suscripción activa." }, { status: 409 });
  }

  const origin = publicEnv().appUrl || new URL(req.url).origin;
  try {
    const pre = await createPreapproval({ userId: user.id, email: user.email, backUrl: `${origin}/suscripcion?retorno=1` });
    if (!pre.init_point) throw new Error("Mercado Pago no devolvió la URL de pago");

    // Guarda la referencia como "pending". Si había un período pagado vigente se conserva.
    const { error } = await admin.from("subscriptions").upsert({
      user_id: user.id,
      provider: "mercadopago",
      provider_subscription_id: pre.id,
      status: existing && existing.status !== "pending" && existing.current_period_end && new Date(existing.current_period_end) > new Date() ? existing.status : "pending",
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);

    return NextResponse.json({ url: pre.init_point });
  } catch (e) {
    console.error("checkout error", e);
    return NextResponse.json({ error: "No pudimos iniciar el pago. Inténtalo de nuevo en unos minutos." }, { status: 502 });
  }
}
