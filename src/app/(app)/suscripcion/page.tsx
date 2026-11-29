import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/subscription";
import { integrationStatus } from "@/lib/env";
import { SubscriptionView } from "./SubscriptionView";

export const metadata: Metadata = { title: "Suscripción" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const access = await getAccess(supabase, user.id, user.created_at);
  const sp = await searchParams;
  const st = integrationStatus();
  return (
    <SubscriptionView
      access={access}
      paymentsReady={st.payments && st.serviceRole}
      returned={sp.retorno === "1"}
      required={sp.estado === "requerida"}
    />
  );
}
