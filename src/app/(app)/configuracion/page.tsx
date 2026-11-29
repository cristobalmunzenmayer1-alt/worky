import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { integrationStatus } from "@/lib/env";
import { SettingsView } from "./SettingsView";

export const metadata: Metadata = { title: "Configuración" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    supabase.rpc("is_admin"),
  ]);
  return <SettingsView email={user.email ?? ""} fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} userId={user.id} status={integrationStatus()} isAdmin={Boolean(isAdmin)} />;
}
