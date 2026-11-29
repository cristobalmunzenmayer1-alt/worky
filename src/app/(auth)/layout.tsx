import Link from "next/link";
import { Logo } from "@/components/Logo";
import { isSupabaseConfigured } from "@/lib/env";
import { Alert } from "@/components/ui/primitives";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-6 py-6 sm:px-10"><Logo /></header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center sm:pt-0">
        <div className="w-full max-w-[400px] animate-fade-in">
          {!isSupabaseConfigured() && (
            <div className="mb-6">
              <Alert tone="warning" title="Autenticación pendiente de configurar">
                Faltan las variables de Supabase. <Link className="underline" href="/configurar">Ver cómo configurarlas</Link>.
              </Alert>
            </div>
          )}
          {children}
        </div>
      </main>
      <footer className="px-6 py-6 text-center text-xs text-faint">© {new Date().getFullYear()} WORKY</footer>
    </div>
  );
}
