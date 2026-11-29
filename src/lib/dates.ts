/** Utilidades de fechas en formato ISO local (YYYY-MM-DD), sin desfases de zona horaria. */

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const todayISO = () => toISODate(new Date());

export function parseISODate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** "YYYY-MM" de una fecha ISO o Date. */
export function monthKey(d: string | Date): string {
  return typeof d === "string" ? d.slice(0, 7) : toISODate(d).slice(0, 7);
}

export const currentMonthKey = () => monthKey(new Date());

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

export const monthStart = (key: string) => `${key}-01`;

const monthFmt = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" });
const monthShortFmt = new Intl.DateTimeFormat("es-CL", { month: "short" });
const dayFmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" });
const fullFmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric" });

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const monthLabel = (key: string) => cap(monthFmt.format(parseISODate(`${key}-01`)));
export const monthShort = (key: string) => cap(monthShortFmt.format(parseISODate(`${key}-01`)).replace(".", ""));
export const dayLabel = (iso: string) => dayFmt.format(parseISODate(iso)).replace(".", "");
export const fullDateLabel = (iso: string) => fullFmt.format(parseISODate(iso));

export function daysBetween(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO).getTime();
  const b = parseISODate(toISO).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Lunes de la semana de la fecha dada. */
export function weekStart(iso: string): string {
  const d = parseISODate(iso);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISODate(d);
}
