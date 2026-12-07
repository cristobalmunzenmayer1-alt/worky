import Link from "next/link";

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--color-ink)" />
      <path d="M15 22l7.5 21L32 26l9.5 17L49 22" fill="none" stroke="var(--color-on-ink)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ href = "/", size = 26 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 select-none" aria-label="WORKY, inicio">
      <LogoMark size={size} />
      <span className="text-[15px] font-semibold tracking-[0.14em] text-ink">WORKY</span>
    </Link>
  );
}
