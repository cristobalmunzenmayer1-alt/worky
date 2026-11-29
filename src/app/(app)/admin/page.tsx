import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv, trialDays } from "@/lib/env";
import { AdminView } from "./AdminView";

export const metadata: Metadata = { title: "Clientes" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) notFound();
  return <AdminView trialDays={trialDays()} appUrl={publicEnv().appUrl || "https://worky-theta.vercel.app"} />;
}
