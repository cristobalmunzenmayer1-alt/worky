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
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  return <SettingsView email={user.email ?? ""} fullName={profile?.full_name ?? ""} userId={user.id} status={integrationStatus()} />;
}
