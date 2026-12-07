import Link from "next/link";
import { Logo } from "@/components/Logo";
import { legalIdentity } from "@/lib/legal";

export const contactEmail = () => process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-canvas/80">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-8">
          <Logo />
          <Link href="/registro" className="text-sm font-medium text-ink-2 hover:text-ink">Crear cuenta</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8 sm:py-16">
        <h1 className="text-[32px] font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted">Última actualización: {updated}</p>
        <article className="mt-10 space-y-8 text-[15px] leading-relaxed text-ink-2 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </article>
      </main>
      <LegalFooter />
    </div>
  );
}

export function LegalFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:px-8">
        <div className="text-center sm:text-left">
          <span>© {new Date().getFullYear()} WORKY</span>
          <LegalIdentityLine className="mt-1 text-xs text-faint" />
        </div>
        <nav className="flex gap-5">
          <Link href="/terminos" className="hover:text-ink">Términos</Link>
          <Link href="/privacidad" className="hover:text-ink">Privacidad</Link>
        </nav>
      </div>
    </footer>
  );
}

export function Contact() {
  const email = contactEmail();
  return email ? <a className="underline" href={`mailto:${email}`}>{email}</a> : <>el correo de contacto indicado en la sección Suscripción de la app</>;
}

/** Línea con el responsable del servicio (nombre/razón social, RUT, domicilio). Se oculta si no está configurada. */
export function LegalIdentityLine({ className }: { className?: string }) {
  const { name, rut, address } = legalIdentity();
  const parts = [name, rut && `RUT ${rut}`, address].filter(Boolean);
  if (parts.length === 0) return null;
  return <p className={className}>{parts.join(" · ")}</p>;
}

/** Bloque de identificación del responsable para los textos legales. */
export function Responsible() {
  const { name, rut, address } = legalIdentity();
  return (
    <ul>
      <li><b>Responsable:</b> {name || "el titular de WORKY"}{rut && <> (RUT {rut})</>}.</li>
      {address && <li><b>Domicilio:</b> {address}.</li>}
      <li><b>Contacto:</b> <Contact /></li>
    </ul>
  );
}
