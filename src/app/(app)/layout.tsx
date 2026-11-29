import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/subscription";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) redirect("/configurar");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, access, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    getAccess(supabase, user.id, user.created_at),
    supabase.rpc("is_admin"),
  ]);

  return (
    <AppShell
      userName={profile?.full_name ?? ""}
      email={user.email ?? ""}
      access={{ kind: access.kind, daysLeft: access.kind === "trial" ? access.daysLeft : undefined }}
      isAdmin={Boolean(isAdmin)}
    >
      {children}
    </AppShell>
  );
}
