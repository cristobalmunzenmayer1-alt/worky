import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo />
      <h1 className="mt-10 text-[56px] font-semibold tracking-tight tabular">404</h1>
      <p className="mt-2 text-muted">Esta página no existe o fue movida.</p>
      <Link href="/" className="mt-8 inline-flex h-10 items-center rounded-[10px] bg-ink px-4 text-sm font-medium text-on-ink">Volver al inicio</Link>
    </div>
  );
}
