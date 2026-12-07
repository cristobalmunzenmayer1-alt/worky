import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/subscription";
import { isSupabaseConfigured } from "@/lib/env";
import { TERMS_VERSION } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) redirect("/configurar");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, access, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("full_name, terms_version, onboarding").eq("id", user.id).maybeSingle(),
    getAccess(supabase, user.id, user.created_at),
    supabase.rpc("is_admin"),
  ]);

  return (
    <AppShell
      userName={profile?.full_name ?? ""}
      email={user.email ?? ""}
      access={{
        kind: access.kind,
        daysLeft: access.kind === "trial" ? access.daysLeft : access.kind === "active" && access.subscription.current_period_end
          ? Math.max(0, Math.ceil((new Date(access.subscription.current_period_end).getTime() - Date.now()) / 86_400_000)) : undefined,
        endsAt: access.kind === "trial" ? access.endsAt : access.kind === "active" ? access.subscription.current_period_end ?? undefined : undefined,
      }}
      isAdmin={Boolean(isAdmin)}
      needsTerms={!isAdmin && profile?.terms_version !== TERMS_VERSION}
      needsWelcome={!isAdmin && !!profile && !(profile.onboarding as { welcome?: string } | null)?.welcome}
    >
      {children}
    </AppShell>
  );
}
