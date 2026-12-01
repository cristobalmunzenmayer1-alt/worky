/**
 * Lectura de cartolas bancarias chilenas (Excel .xls/.xlsx, CSV o "Excel" HTML).
 * Todo se procesa en el navegador: el archivo nunca se sube a un servidor.
 */
import type { ExpenseCategory, IncomeCategory } from "./types";
import { todayISO, toISODate } from "./dates";

export type Kind = "expense" | "income";

export interface ColumnMap {
  date: number;
  description: number;
  /** Columna única de monto (con signo, o con columna de tipo). */
  amount?: number;
  /** Columnas separadas de cargos y abonos. */
  debit?: number;
  credit?: number;
  /** Columna que dice si es cargo o abono ("C", "A", "Cargo", "Abono"...). */
  type?: number;
}

export interface ParsedSheet {
  rows: unknown[][];
  headerRow: number;        // -1 si no se encontró encabezado
  headers: string[];
  map: ColumnMap | null;    // null si no se pudo detectar
}

export interface Movement {
  key: string;              // identificador estable dentro del archivo
  date: string;             // YYYY-MM-DD
  description: string;      // texto limpio para mostrar y guardar
  raw: string;              // descripción original
  amount: number;           // siempre positivo
  kind: Kind;
  category: string;
  suggested: string;        // categoría sugerida originalmente
  selected: boolean;
  excludedReason?: string;  // por qué se sugiere no importar
  duplicate?: boolean;
  hash?: string;
}

// ---------------------------------------------------------------------------
// Lectura del archivo
// ---------------------------------------------------------------------------
export async function readWorkbook(file: File): Promise<unknown[][]> {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const isCsv = /\.(csv|txt)$/i.test(file.name);
  let wb;
  if (isCsv) {
    // Detecta el separador (los bancos chilenos suelen usar ";") y respeta tildes.
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
    const first = text.split(/\r?\n/).find((l) => l.trim()) ?? "";
    const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : first.includes("\t") ? "\t" : ",";
    wb = XLSX.read(text, { type: "string", FS: sep, cellDates: true, raw: true });
  } else {
    // Muchos bancos exportan "Excel" que en realidad es HTML: se lee como texto
    // para que "28.700" no se interprete como 28,7.
    const head = new TextDecoder("utf-8").decode(buf.slice(0, 512)).replace(/^\uFEFF/, "").trimStart().toLowerCase();
    if (head.startsWith("<")) {
      let text = new TextDecoder("utf-8").decode(buf);
      if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(buf);
      wb = XLSX.read(text, { type: "string", raw: true });
    } else {
      wb = XLSX.read(buf, { type: "array", cellDates: true });
    }
  }
  // Hoja con más filas no vacías.
  let best: unknown[][] = [];
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: true, defval: null, blankrows: false });
    if (rows.length > best.length) best = rows;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Detección de columnas
// ---------------------------------------------------------------------------
const norm = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const H = {
  date: /^(fecha|fec\.?|dia|fecha (de )?(operacion|movimiento|transaccion|contable|compra))\b/,
  description: /(descrip|detalle|glosa|concepto|movimiento|transacc|comercio|referencia|nombre)/,
  debit: /(cargo|debito|giro|egreso|retiro|salida)s?\b/,
  credit: /(abono|credito|deposito|ingreso|entrada)s?\b/,
  amount: /(monto|importe|valor|total)/,
  type: /^(tipo|c\/a|cargo\/abono|d\/c|tipo (de )?mov)/,
  skip: /(saldo|n[°o]?\s*(de\s*)?(doc|operacion|op\.)|sucursal|cuota)/,
};

export function detectColumns(rows: unknown[][]): ParsedSheet {
  let bestRow = -1, bestScore = 0;
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const cells = (rows[i] ?? []).map(norm);
    let score = 0;
    if (cells.some((c) => H.date.test(c))) score += 2;
    if (cells.some((c) => H.description.test(c) && !H.skip.test(c))) score += 1;
    if (cells.some((c) => (H.debit.test(c) || H.credit.test(c) || H.amount.test(c)) && !H.skip.test(c))) score += 2;
    if (score > bestScore) { bestScore = score; bestRow = i; }
  }
  if (bestScore < 4) return { rows, headerRow: -1, headers: [], map: null };

  const headers = (rows[bestRow] ?? []).map((c) => String(c ?? "").trim());
  const n = headers.map(norm);
  const find = (re: RegExp, exclude?: (c: string) => boolean) => n.findIndex((c) => re.test(c) && !H.skip.test(c) && !(exclude?.(c)));
  const map: ColumnMap = { date: find(H.date), description: find(H.description, (c) => H.date.test(c)) };
  const debit = find(H.debit, (c) => H.description.test(c) && !/cargo/.test(c));
  const credit = find(H.credit, (c) => /tarjeta/.test(c));
  if (debit >= 0 && credit >= 0 && debit !== credit) { map.debit = debit; map.credit = credit; }
  else {
    const amt = find(H.amount);
    if (amt >= 0) map.amount = amt;
    else if (debit >= 0) map.amount = debit;
    const type = find(H.type);
    if (type >= 0 && type !== map.amount) map.type = type;
  }
  if (map.description < 0) {
    // La columna de texto más larga que no sea fecha ni monto.
    const sample = rows.slice(bestRow + 1, bestRow + 15);
    let bestCol = -1, bestLen = 0;
    headers.forEach((_, c) => {
      if ([map.date, map.amount, map.debit, map.credit, map.type].includes(c)) return;
      const len = sample.reduce((a, r) => a + (typeof r?.[c] === "string" ? String(r[c]).length : 0), 0);
      if (len > bestLen) { bestLen = len; bestCol = c; }
    });
    map.description = bestCol;
  }
  const ok = map.date >= 0 && map.description >= 0 && (map.amount !== undefined || (map.debit !== undefined && map.credit !== undefined));
  return { rows, headerRow: bestRow, headers, map: ok ? map : null };
}

// ---------------------------------------------------------------------------
// Fechas y montos en formato chileno
// ---------------------------------------------------------------------------
export function parseDate(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) {
    // SheetJS entrega la fecha en hora local; corregimos el desfase de medianoche.
    return toISODate(new Date(v.getTime() + 12 * 3600_000));
  }
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400_000));
    return toISODate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/);
  if (m) {
    let y = m[3] ? +m[3] : new Date().getFullYear();
    if (y < 100) y += 2000;
    const iso = valid(y, +m[2], +m[1]);
    // Sin año: si queda en el futuro, era del año pasado.
    if (iso && !m[3] && iso > todayISO()) return valid(y - 1, +m[2], +m[1]);
    return iso;
  }
  const meses: Record<string, number> = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };
  m = norm(s).match(/^(\d{1,2})[\s/-]+([a-z]{3})[a-z]*\.?[\s/-]*(\d{2,4})?/);
  if (m && meses[m[2]]) {
    let y = m[3] ? +m[3] : new Date().getFullYear();
    if (y < 100) y += 2000;
    return valid(y, meses[m[2]], +m[1]);
  }
  return null;
}
function valid(y: number, mo: number, d: number) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const dt = new Date(y, mo - 1, d);
  return dt.getMonth() === mo - 1 ? toISODate(dt) : null;
}

/** "$ 1.234", "-1.234", "1.234,50", "(12.990)", 1234 → número con signo. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === "number") return isFinite(v) ? v : null;
  let s = String(v ?? "").trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/^-|-$/.test(s.replace(/\s/g, ""))) neg = true;
  s = s.replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(".")) s = /\.\d{3}(\.|$)/.test(s) ? s.replace(/\./g, "") : s;
  const n = parseFloat(s);
  return isFinite(n) ? (neg ? -n : n) : null;
}

// ---------------------------------------------------------------------------
// Categorización y exclusiones
// ---------------------------------------------------------------------------
const EXPENSE_RULES: [RegExp, ExpenseCategory][] = [
  [/lider|jumbo|unimarc|tottus|santa isabel|acuenta|ekono|alvi|mayorista|supermerc|minimarket|panaderia|carniceria|verduleria|rappi|pedidosya|uber ?eats|cornershop|justo|mcdonald|burger|kfc|starbucks|juan maestro|dominos|papa johns|sushi|restaurant|cafe|almacen|botilleria|oxxo|ok market|big john/, "alimentacion"],
  [/copec|shell|petrobras|aramco|enex|esso|uber(?! ?eats)|cabify|didi|beat|metro|bip|red movilidad|transantiago|autopista|tag|costanera|vespucio|estacionamiento|parking|latam|sky airline|jetsmart|turbus|pullman|bencin/, "transporte"],
  [/netflix|spotify|disney|hbo|max\.com|prime video|youtube|apple\.com|steam|playstation|xbox|nintendo|cine|cinemark|cineplanet|hoyts|ticketmaster|puntoticket|passline|twitch/, "entretenimiento"],
  [/falabella|ripley|paris|hites|la polar|h&m|zara|adidas|nike|mercado ?libre|aliexpress|shein|temu|amazon|sodimac|easy|ikea|abcdin|corona|dafiti|mall/, "compras"],
  [/universidad|colegio|instituto|udemy|coursera|platzi|domestika|libreria|matricula|arancel|duoc|inacap|preuniversitario/, "educacion"],
  [/farmacia|cruz verde|salcobrand|ahumada|dr\.? simi|clinica|hospital|isapre|fonasa|dental|medic|laboratorio|optica|integramedica|redsalud|bupa/, "salud"],
  [/enel|cge|chilquinta|aguas andinas|esval|essbio|metrogas|abastible|lipigas|gasco|vtr|entel|movistar|wom|claro|mundo|gtd|arriendo|dividendo|gastos comunes|condominio|edificio|seguro hogar/, "hogar"],
];
const INCOME_RULES: [RegExp, IncomeCategory][] = [
  [/remuneracion|sueldo|liquidacion|nomina|pago de remun|haberes/, "sueldo"],
  [/honorario|boleta/, "freelance"],
  [/devolucion|reembolso|reversa|anulacion/, "reembolso"],
  [/interes|dividendo|fondo mutuo|rescate|fintual|racional|deposito a plazo/, "inversiones"],
  [/venta|factura|mercado ?pago|webpay|transbank|flow\b|sumup|getnet/, "negocio"],
];
const EXCLUDE: [RegExp, string][] = [
  [/traspaso|transferencia a (mi|cuenta propia)|entre cuentas propias|cta\.? propia/, "Traspaso entre tus cuentas"],
  [/pago (de )?(tarjeta|tc\b|t\.c\.)|pago tarj|pago cmr|pago visa|pago mastercard|pago linea de credito|abono tarjeta/, "Pago de tarjeta (sus compras se registran aparte)"],
  [/^saldo|saldo (inicial|anterior|final)|total (cargos|abonos)/, "Línea de saldo o total"],
];

export interface Rule { kind: Kind; pattern: string; category: string }

/** Texto limpio: sin códigos largos ni espacios extra, con mayúscula inicial en cada palabra. */
export function cleanDescription(raw: string) {
  const s = raw.replace(/\s+/g, " ").replace(/\b\d{6,}\b/g, "").replace(/\s{2,}/g, " ").trim();
  return s.toLowerCase().replace(/(^|[\s(/-])([a-záéíóúñ])/g, (_, a, b) => a + b.toUpperCase()).slice(0, 200) || "Movimiento";
}

/** Patrón para recordar la categoría de un comercio: primeras palabras significativas. */
export function patternFor(raw: string) {
  const words = norm(raw).replace(/[^a-z0-9& ]/g, " ").split(/\s+/)
    .filter((w) => w.length > 1 && !/^\d+$/.test(w) && !["compra", "pago", "cargo", "abono", "transferencia", "de", "a", "en", "pos", "web", "nac", "int", "tef", "giro", "cuenta"].includes(w));
  return words.slice(0, 2).join(" ").slice(0, 80);
}

export function suggestCategory(raw: string, kind: Kind, rules: Rule[]): string {
  const t = norm(raw);
  const own = rules.find((r) => r.kind === kind && r.pattern && t.includes(r.pattern));
  if (own) return own.category;
  if (kind === "expense") return EXPENSE_RULES.find(([re]) => re.test(t))?.[1] ?? "otros";
  return INCOME_RULES.find(([re]) => re.test(t))?.[1] ?? "otros";
}

// ---------------------------------------------------------------------------
// Conversión a movimientos
// ---------------------------------------------------------------------------
export function toMovements(sheet: ParsedSheet, map: ColumnMap, opts: { allExpenses?: boolean; rules: Rule[] }): Movement[] {
  const out: Movement[] = [];
  const seen = new Map<string, number>();
  for (let i = sheet.headerRow + 1; i < sheet.rows.length; i++) {
    const r = sheet.rows[i] ?? [];
    const date = parseDate(r[map.date]);
    if (!date) continue;
    const raw = String(r[map.description] ?? "").replace(/\s+/g, " ").trim();
    let amount: number | null = null, kind: Kind = "expense";
    if (map.debit !== undefined && map.credit !== undefined) {
      const d = parseAmount(r[map.debit]), c = parseAmount(r[map.credit]);
      if (d && Math.abs(d) > 0) { amount = Math.abs(d); kind = "expense"; }
      else if (c && Math.abs(c) > 0) { amount = Math.abs(c); kind = "income"; }
    } else if (map.amount !== undefined) {
      const a = parseAmount(r[map.amount]);
      if (a !== null && a !== 0) {
        amount = Math.abs(a);
        const tipo = map.type !== undefined ? norm(r[map.type]) : "";
        if (opts.allExpenses) kind = "expense";
        else if (tipo) kind = /^(a|abono|c(r|redito)?\b|ingreso|deposito|\+)/.test(tipo) && !/^(c|cargo)$/.test(tipo) ? "income" : "expense";
        else kind = a < 0 ? "expense" : "income";
      }
    }
    if (!amount || amount < 1) continue;
    const t = norm(raw);
    const excl = EXCLUDE.find(([re]) => re.test(t));
    const category = suggestCategory(raw, kind, opts.rules);
    const base = `${kind}|${date}|${Math.round(amount)}|${t}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    out.push({
      key: `${base}|${n}`, date, raw, description: cleanDescription(raw || (kind === "income" ? "Abono" : "Cargo")),
      amount: Math.round(amount), kind, category, suggested: category,
      selected: !excl, excludedReason: excl?.[1],
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Huella SHA-256 (hex, 40 caracteres) para detectar duplicados entre importaciones. */
export async function hashMovement(m: Movement) {
  const data = new TextEncoder().encode(m.key);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
