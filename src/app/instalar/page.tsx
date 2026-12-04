import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { InstallApp } from "@/components/pwa/InstallApp";

export const metadata: Metadata = {
  title: "Instalar la app",
  description: "Agrega WORKY a la pantalla de inicio de tu celular y ábrela como una app.",
  alternates: { canonical: "/instalar" },
};

export default function InstalarPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-6 py-6 sm:px-10"><Link href="/"><Logo /></Link></header>
      <main className="flex flex-1 justify-center px-4 pb-16 pt-4 sm:pt-10">
        <div className="w-full max-w-[440px] animate-fade-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={72} height={72} className="mb-5 size-[72px] rounded-[18px] shadow-sm" />
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Lleva WORKY en tu celular</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            Agrega WORKY a tu pantalla de inicio y ábrela con un toque, como cualquier app.
          </p>
          <div className="mt-6 rounded-[14px] border border-line bg-surface p-5">
            <InstallApp />
          </div>
          <p className="mt-6 text-center text-sm text-muted">
            ¿Prefieres el navegador? <Link href="/login" className="font-medium text-ink underline-offset-4 hover:underline">Inicia sesión aquí</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
