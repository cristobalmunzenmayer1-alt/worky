"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, LogOut, Menu, MessageSquare, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { cn } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { InstallBanner } from "@/components/pwa/InstallBanner";
import { ClaimReferral } from "@/components/app/ClaimReferral";
import { TermsGate } from "@/components/app/TermsGate";
import { ThemeToggle } from "@/components/theme/ThemeControls";
import { WelcomeWizard } from "@/components/onboarding/WelcomeWizard";
import { NAV_ACCOUNT, NAV_ADMIN, NAV_LIFE, NAV_MAIN, type NavItem } from "./nav";

export interface ShellAccess { kind: "active" | "trial" | "locked"; daysLeft?: number; endsAt?: string }

export function AppShell({ children, userName, email, access, isAdmin = false, needsTerms = false, needsWelcome = false }: {
  children: React.ReactNode; userName: string; email: string; access: ShellAccess; isAdmin?: boolean; needsTerms?: boolean; needsWelcome?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const nav = (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto px-3 pb-4">
      <Group items={NAV_MAIN} pathname={pathname} label="Finanzas" />
      <Group items={NAV_LIFE} pathname={pathname} label="Organización" />
      {isAdmin && <Group items={NAV_ADMIN} pathname={pathname} label="Administración" />}
      <Group items={NAV_ACCOUNT} pathname={pathname} label="Cuenta" />
      <div className="mt-auto space-y-3">
        {access.kind === "trial" && !isAdmin && (
          <Link href="/suscripcion" className="block rounded-xl border border-line bg-canvas p-3 text-[13px] transition hover:border-line-strong">
            <div className="font-medium text-ink">Prueba gratuita</div>
            <div className="mt-0.5 text-muted">Te quedan {access.daysLeft} {access.daysLeft === 1 ? "día" : "días"}. Activa WORKY PRO.</div>
          </Link>
        )}
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-on-ink">
            {(userName || email).charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-ink">{userName || "Mi cuenta"}</div>
            <div className="truncate text-xs text-muted">{email}</div>
          </div>
          <ThemeToggle />
          <button onClick={signOut} className="rounded-lg p-2 text-muted transition hover:bg-ink/[0.05] hover:text-ink" aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-canvas lg:flex">
        <div className="px-6 pb-6 pt-6"><Logo href="/dashboard" /></div>
        {nav}
      </aside>

      {/* Barra superior móvil */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur lg:hidden">
        <Logo href="/dashboard" size={24} />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-ink-2 hover:bg-ink/[0.05]" aria-label="Abrir menú">
          <Menu className="size-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-scrim animate-fade-in" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-canvas shadow-lift animate-fade-in">
            <div className="flex items-center justify-between px-6 py-5">
              <Logo href="/dashboard" size={24} />
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-muted hover:bg-ink/[0.05]" aria-label="Cerrar menú">
                <X className="size-4" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10 animate-fade-in">
        {!isAdmin && access.kind !== "locked" && access.daysLeft !== undefined && access.daysLeft <= 5 && pathname !== "/suscripcion" && (
          <PaymentReminder kind={access.kind} daysLeft={access.daysLeft} endsAt={access.endsAt} />
        )}
        {!isAdmin && <AdminMessages />}
        <InstallBanner />
        <ClaimReferral />
        {children}
      </main>
      {needsTerms && <TermsGate onSignOut={signOut} />}
      {!needsTerms && needsWelcome && access.kind !== "locked" && <WelcomeWizard userName={userName} />}
    </div>
  );
}

function Group({ items, pathname, label }: { items: NavItem[]; pathname: string; label: string }) {
  return (
    <div>
      <div className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-faint">{label}</div>
      <ul className="space-y-0.5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href}>
              <Link href={href}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] transition-colors",
                  active ? "bg-surface font-medium text-ink shadow-soft ring-1 ring-line" : "text-ink-2 hover:bg-ink/[0.04] hover:text-ink")}>
                <Icon className={cn("size-[17px]", active ? "text-ink" : "text-muted")} strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PaymentReminder({ kind, daysLeft, endsAt }: { kind: "active" | "trial"; daysLeft: number; endsAt?: string }) {
  const date = endsAt ? new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long" }).format(new Date(endsAt)) : null;
  const when = daysLeft <= 0 ? "hoy" : daysLeft === 1 ? "mañana" : `en ${daysLeft} días`;
  return (
    <Link href="/suscripcion"
      className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-ink-2 transition hover:border-warning/50 sm:flex-row sm:items-center">
      <Clock className="size-5 shrink-0 text-warning" />
      <span className="flex-1">
        <b className="text-ink">{kind === "trial" ? "Tu prueba gratuita termina" : "Tu plan vence"} {when}{date ? ` (${date})` : ""}.</b>{" "}
        Transfiere $9.999 para seguir usando WORKY sin interrupciones.
      </span>
      <span className="inline-flex items-center gap-1 font-medium text-ink">Ver cómo pagar <ArrowRight className="size-4" /></span>
    </Link>
  );
}

type ClientMessage = { id: string; body: string; created_at: string };

/** Mensajes personalizados del administrador que el cliente aún no ha leído. */
function AdminMessages() {
  const [messages, setMessages] = useState<ClientMessage[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    createClient()
      .from("client_messages")
      .select("id, body, created_at")
      .is("read_at", null)
      .order("created_at", { ascending: true })
      .then(({ data }) => { if (alive && data) setMessages(data as ClientMessage[]); });
    return () => { alive = false; };
  }, []);

  async function markRead(id: string) {
    setBusy(id);
    await createClient().from("client_messages").update({ read_at: new Date().toISOString() }).eq("id", id);
    setBusy(null);
    setMessages((m) => m.filter((x) => x.id !== id));
  }

  if (messages.length === 0) return null;
  return (
    <div className="mb-6 space-y-3">
      {messages.map((m) => (
        <div key={m.id} role="status" className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-4 shadow-sm sm:flex-row sm:items-start">
          <div className="flex min-w-0 flex-1 gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <MessageSquare className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                Mensaje de WORKY
                <span className="ml-2 font-normal text-muted">
                  {new Date(m.created_at).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}
                </span>
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-2">{m.body}</p>
            </div>
          </div>
          <button type="button" onClick={() => markRead(m.id)} disabled={busy === m.id}
            className="h-9 shrink-0 self-end rounded-[10px] bg-ink px-4 text-sm font-medium text-on-ink transition hover:bg-ink/85 disabled:opacity-60 sm:self-start">
            Entendido
          </button>
        </div>
      ))}
    </div>
  );
}
