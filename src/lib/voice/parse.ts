/**
 * Intérprete del "Cierre del día": convierte lo que el usuario dice o escribe en
 * español chileno coloquial en gastos, ingresos, hábitos y eventos.
 *
 * Funciona 100% en el navegador, sin servicios externos. Todo el análisis se hace
 * sobre una copia "plegada" del texto (minúsculas, sin tildes) que conserva las
 * mismas posiciones que el original, así las descripciones mantienen sus tildes y
 * mayúsculas.
 */
import type { EventKind, ExpenseCategory, IncomeCategory } from "@/lib/types";
import { addDays, parseISODate, toISODate } from "@/lib/dates";

export type ItemType = "expense" | "income" | "habit" | "event";

export interface Draft {
  id: string;
  type: ItemType;
  /** Fragmento de texto del que salió el ítem. */
  source: string;
  amount: number | null;
  /** Descripción (gasto/ingreso) o título (evento). */
  description: string;
  expenseCategory: ExpenseCategory;
  incomeCategory: IncomeCategory;
  date: string;
  /** "HH:MM" o null. */
  time: string | null;
  eventKind: EventKind;
  notes: string;
  /** Hábito existente reconocido, o null para crear uno nuevo con `habitName`. */
  habitId: string | null;
  habitName: string;
}

export interface HabitRef { id: string; name: string }
export interface ParseResult { items: Draft[]; ignored: string[] }

// ---------------------------------------------------------------------------
// Texto plegado con posiciones estables
// ---------------------------------------------------------------------------
export function fold(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    let d = c.normalize("NFD")[0] ?? c;
    if (d.length !== 1) d = c;
    const l = d.toLowerCase();
    out += l.length === 1 ? l : d;
  }
  return out;
}

class Clause {
  readonly orig: string;
  readonly f: string;
  private used: boolean[];
  constructor(orig: string) {
    this.orig = orig;
    this.f = fold(orig);
    this.used = new Array(orig.length).fill(false);
  }
  private free(s: number, e: number) {
    for (let i = s; i < e; i++) if (this.used[i]) return false;
    return true;
  }
  mark(s: number, e: number) { for (let i = s; i < e; i++) this.used[i] = true; }
  /** Primera coincidencia (regex global) que no se superpone con texto ya usado; la marca como usada. */
  take(re: RegExp): RegExpExecArray | null {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.f))) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      if (this.free(m.index, m.index + m[0].length)) { this.mark(m.index, m.index + m[0].length); return m; }
    }
    return null;
  }
  takeAll(re: RegExp) { while (this.take(re)); }
  /** Palabras aún no usadas, con su posición. */
  tokens(): { t: string; s: number; e: number }[] {
    const out: { t: string; s: number; e: number }[] = [];
    const re = /\$?\d[\d.,]*[a-z]*|[a-z]+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.f))) if (this.free(m.index, m.index + m[0].length)) out.push({ t: m[0], s: m.index, e: m.index + m[0].length });
    return out;
  }
  /** Texto original que no fue usado por ningún extractor. */
  rest(): string {
    let s = "";
    for (let i = 0; i < this.orig.length; i++) s += this.used[i] ? " " : this.orig[i];
    return s;
  }
}

// ---------------------------------------------------------------------------
// Montos: "5 lucas", "$5.000", "cinco mil quinientos", "luca y media", "medio palo"…
// ---------------------------------------------------------------------------
const NUM: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22,
  veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
  veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80,
  noventa: 90, cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600,
  setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
  medio: 0.5, media: 0.5,
};
const TENS = new Set(["veinte", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"]);
/** Jerga chilena de dinero → multiplicador. */
const UNITS: Record<string, number> = {
  luca: 1000, lucas: 1000, k: 1000, gamba: 100, gambas: 100, quina: 500, quinas: 500,
  palo: 1_000_000, palos: 1_000_000, peso: 1, pesos: 1, clp: 1,
};

function parseDigits(raw: string): number | null {
  const s = raw.replace(/^\$/, "");
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, "")); // 5.000 / 1,500,000
  if (/^\d+[.,]\d{1,2}$/.test(s)) return Number(s.replace(",", ".")); // 5,5 (lucas)
  if (/^\d+$/.test(s)) return Number(s);
  return null;
}

interface Amount { value: number; s: number; e: number; strong: boolean; unit: boolean }

function amountAt(toks: { t: string; s: number; e: number }[], i: number): Amount | null {
  let total = 0, cur = 0, j = i, any = false, strong = false, unit = false, mult = 1, lastSmall: string | null = null;
  const start = toks[i].s;
  for (; j < toks.length; j++) {
    const t = toks[j].t;
    const dm = /^(\$?\d[\d.,]*)(k|mil|lucas?)?$/.exec(t);
    if (dm) {
      if (any && !lastSmall) break;
      const v = parseDigits(dm[1]);
      if (v === null) break;
      if (t.startsWith("$")) strong = true;
      cur += v; any = true; lastSmall = "digit";
      if (dm[2] === "mil") { total += cur * 1000; cur = 0; strong = true; lastSmall = null; }
      else if (dm[2]) { mult = 1000; unit = true; strong = true; j++; break; }
      else if (v >= 100) strong = true;
      continue;
    }
    if (t in NUM) {
      // "una pizza" no es un monto: las palabras numéricas necesitan una unidad después.
      if (lastSmall === "digit") break;
      cur += NUM[t]; any = true; lastSmall = t; continue;
    }
    if (t === "y" && lastSmall && TENS.has(lastSmall) && toks[j + 1] && NUM[toks[j + 1].t] && NUM[toks[j + 1].t] < 10) continue;
    if (t === "mil") { total += (cur || 1) * 1000; cur = 0; any = true; strong = true; lastSmall = null; continue; }
    if (t === "millon" || t === "millones") { total = (total + (cur || 1)) * 1_000_000; cur = 0; any = true; strong = true; lastSmall = null; mult = 1; continue; }
    if (t === "de" && toks[j + 1] && /^(pesos|lucas)$/.test(toks[j + 1].t) && total >= 1_000_000) continue;
    if (t in UNITS) {
      const u = UNITS[t];
      // "palo" suelto puede ser un objeto: exige "un"/"medio" antes.
      if ((t === "palo" || t === "palos") && !any) break;
      if (!any && t !== "luca" && t !== "lucas" && t !== "gamba" && t !== "quina") break;
      if (!any) cur = 1;
      mult = u; unit = u !== 1 || unit; strong = true; any = true; j++;
      break;
    }
    break;
  }
  if (!any) return null;
  let value = (total + cur) * mult;
  let end = toks[j - 1]?.e ?? toks[i].e;
  // "luca y media", "un palo y medio", "un millón y medio"
  if (toks[j]?.t === "y" && toks[j + 1] && /^(medio|media)$/.test(toks[j + 1].t) && (mult > 1 || total >= 1_000_000)) {
    value += (mult > 1 ? mult : 1_000_000) / 2;
    end = toks[j + 1].e;
  }
  if (!strong || !Number.isFinite(value) || value <= 0 || value > 10_000_000_000) {
    return { value, s: start, e: end, strong: false, unit };
  }
  return { value: Math.round(value), s: start, e: end, strong: true, unit };
}

/** "30 lucas de gastos comunes" → quita el "de" que queda colgando tras el monto. */
function eatPrep(c: Clause, end: number) {
  const m = /^\s+(?:de|del|en)\b/.exec(c.f.slice(end));
  if (m) c.mark(end, end + m[0].length);
}

function takeAmount(c: Clause, lucasContext: boolean): Amount | null {
  const toks = c.tokens();
  let weak: Amount | null = null;
  for (let i = 0; i < toks.length; i++) {
    const a = amountAt(toks, i);
    if (!a) continue;
    if (a.strong) { c.mark(a.s, a.e); eatPrep(c, a.e); return a; }
    // "y 3 en pan" después de haber hablado en lucas → 3.000
    if (!weak && /^\d+$/.test(toks[i].t) && a.value < 100 && lucasContext) weak = { ...a, value: a.value * 1000, strong: true };
  }
  if (weak) { c.mark(weak.s, weak.e); eatPrep(c, weak.e); }
  return weak;
}

// ---------------------------------------------------------------------------
// Horas: "a las 5", "a las 17:30", "a las ocho y media de la mañana", "al mediodía"
// ---------------------------------------------------------------------------
const HOURW: Record<string, number> = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const MINW: Record<string, number> = { media: 30, cuarto: 15, diez: 10, quince: 15, veinte: 20, veinticinco: 25, cuarenta: 40, cinco: 5 };
const pad = (n: number) => String(n).padStart(2, "0");

function takeTime(c: Clause): string | null {
  if (c.take(/\b(?:al|a)\s+medio\s?dia\b/g)) return "12:00";
  if (c.take(/\ba\s+(?:la\s+)?medianoche\b/g)) return "00:00";
  const re = /\b(?:(?:como|tipo|a eso de)\s+)?(?:a\s+las|a\s+la)\s+(\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:(?::|\.|h)(\d{2}))?(?:\s*(?:hrs|hr|horas|h)\b)?(?:\s+y\s+(media|cuarto|diez|quince|veinte|veinticinco|cuarenta|cinco|\d{1,2}))?(?:\s+menos\s+(cuarto|diez|cinco|veinte))?(?:\s*(?:de\s+la|en\s+la|por\s+la)?\s*(manana|tarde|noche|madrugada|am|pm))?/g;
  let m = c.take(re);
  let h: number, min = 0, qual: string | undefined;
  if (m) {
    h = /^\d+$/.test(m[1]) ? Number(m[1]) : HOURW[m[1]];
    if (m[2]) min = Number(m[2]);
    if (m[3]) min = /^\d+$/.test(m[3]) ? Number(m[3]) : MINW[m[3]] ?? 0;
    if (m[4]) { h -= 1; min = 60 - (MINW[m[4]] ?? 15); }
    qual = m[5];
  } else {
    m = c.take(/\b(\d{1,2}):(\d{2})\s*(?:hrs|horas|h)?\b|\b(\d{1,2})\s*(?:hrs|horas)\b/g);
    if (!m) return null;
    h = Number(m[1] ?? m[3]);
    min = m[2] ? Number(m[2]) : 0;
    qual = undefined;
    if (h >= 13) return h <= 23 && min < 60 ? `${pad(h)}:${pad(min)}` : null;
  }
  if (!Number.isFinite(h) || h > 23 || min > 59) return null;
  if ((qual === "tarde" || qual === "noche" || qual === "pm") && h < 12) h += 12;
  else if ((qual === "manana" || qual === "madrugada" || qual === "am") && h === 12) h = 0;
  else if (!qual && h >= 1 && h <= 7) h += 12; // "a las 5" casi siempre es de la tarde
  return `${pad(h)}:${pad(min)}`;
}

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------
type DateSpec =
  | { k: "rel"; days: number }
  | { k: "dow"; dow: number; mod: "next" | "past" | null }
  | { k: "day"; day: number; month?: number; year?: number };

const DOW: Record<string, number> = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
const MONTHS: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9,
  octubre: 10, noviembre: 11, diciembre: 12,
};
const NUM_SMALL: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15 };

function takeDate(c: Clause): DateSpec | null {
  // Partes del día que NO son "mañana" (el día siguiente).
  if (c.take(/\besta\s+(?:manana|tarde|noche)\b|\bhoy(?:\s+dia)?\b/g)) return { k: "rel", days: 0 };
  c.takeAll(/\b(?:en|por|de|a)\s+la\s+(?:manana|tarde|noche)\b/g);
  if (c.take(/\bpasado\s+manana\b/g)) return { k: "rel", days: 2 };
  if (c.take(/\b(?:antes\s+de\s+ayer|anteayer|antier)\b/g)) return { k: "rel", days: -2 };
  if (c.take(/\bayer\b/g)) return { k: "rel", days: -1 };
  if (c.take(/\bmanana\b/g)) return { k: "rel", days: 1 };
  let m = c.take(/\ben\s+(\d{1,2}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince)\s+(dias?|semanas?)\b/g);
  if (m) { const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM_SMALL[m[1]]; return { k: "rel", days: m[2].startsWith("semana") ? n * 7 : n }; }
  if (c.take(/\b(?:la\s+)?(?:proxima|otra)\s+semana\b|\bla\s+semana\s+que\s+viene\b/g)) return { k: "rel", days: 7 };
  if (c.take(/\b(?:este|el)\s+fin\s+de\s+semana\b/g)) return { k: "dow", dow: 6, mod: null };
  m = c.take(/\b(?:el\s+|este\s+|esta\s+)?(proximo\s+|otro\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)(\s+(?:pasado|que\s+viene|proximo|siguiente))?\b/g);
  if (m) {
    const after = (m[3] ?? "").trim();
    const mod = m[1] || /viene|proximo|siguiente/.test(after) ? "next" : after === "pasado" ? "past" : null;
    return { k: "dow", dow: DOW[m[2]], mod };
  }
  m = c.take(/\b(?:el\s+)?(?:dia\s+)?(\d{1,2}|primero)\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de|del)\s+(\d{4}))?\b/g);
  if (m) return { k: "day", day: m[1] === "primero" ? 1 : Number(m[1]), month: MONTHS[m[2]], year: m[3] ? Number(m[3]) : undefined };
  m = c.take(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/g);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : undefined;
    return { k: "day", day: Number(m[1]), month: Number(m[2]), year: y };
  }
  m = c.take(/\bel\s+(?:dia\s+)?(\d{1,2}|primero)\b(?!\s*(?:lucas?|mil|pesos?|k\b|gambas?|quinas?|palos?|millon))(?:\s+de\s+este\s+mes)?/g);
  if (m) return { k: "day", day: m[1] === "primero" ? 1 : Number(m[1]) };
  if (c.take(/\b(?:a\s+)?fin(?:es)?\s+de\s+mes\b/g)) return { k: "day", day: 31 };
  return null;
}

function resolveDate(spec: DateSpec | null, today: string, future: boolean): string {
  if (!spec) return today;
  if (spec.k === "rel") return addDays(today, spec.days);
  const t = parseISODate(today);
  if (spec.k === "dow") {
    const cur = t.getDay();
    if (spec.mod === "past" || (!future && spec.mod !== "next")) {
      const back = (cur - spec.dow + 7) % 7;
      return addDays(today, -(back === 0 && spec.mod === "past" ? 7 : back));
    }
    const fwd = (spec.dow - cur + 7) % 7;
    return addDays(today, fwd === 0 && spec.mod === "next" ? 7 : fwd);
  }
  const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate();
  const make = (y: number, m: number) => toISODate(new Date(y, m - 1, Math.min(spec.day, lastDay(y, m))));
  let y = spec.year ?? t.getFullYear();
  let m = spec.month ?? t.getMonth() + 1;
  let iso = make(y, m);
  if (!spec.year) {
    if (future && iso < today) { if (spec.month) y++; else { m++; if (m > 12) { m = 1; y++; } } iso = make(y, m); }
    else if (!future && iso > today) { if (spec.month) y--; else { m--; if (m < 1) { m = 12; y--; } } iso = make(y, m); }
  }
  return iso;
}

function isFutureSpec(s: DateSpec | null, today: string): boolean {
  if (!s) return false;
  if (s.k === "rel") return s.days > 0;
  if (s.k === "dow") return s.mod === "next";
  if (s.month || s.year) return resolveDate(s, today, true) > today && resolveDate(s, today, false) > today;
  return s.day > parseISODate(today).getDate();
}

// ---------------------------------------------------------------------------
// Clasificación
// ---------------------------------------------------------------------------
const EXP_STRONG = /\b(?:me\s+)?(?:gaste|gastamos|gaste|pague|pagamos|compre|compramos|eche|echamos|cargue|recargue|carge|cancele|transferi|le\s+transferi|le\s+pase|done|aporte|preste|arrende)\b/;
const EXP_WEAK = /\b(?:me\s+costo|costo|costaron|me\s+salio|salio|salieron|invite|almorce|cene|desayune|tome|tomamos|pedi|pedimos|le\s+di|di|gasto|pago)\b/;
const INC_STRONG = /\b(?:me|nos)\s+(?:pagaron|pago|depositaron|deposito|transfirieron|transfirio|abonaron|abono|devolvieron|devolvio|regalaron|reembolsaron|llego\s+el\s+sueldo)\b|\b(?:recibi|recibimos|gane|ganamos|cobre|cobramos|vendi|vendimos)\b/;
const INC_WEAK = /\b(?:me|nos)\s+(?:dieron|dio|llego|llegaron|cayo|cayeron|pasaron|paso|prestaron|regalo)\b|\b(?:sueldo|remuneracion|honorarios|propinas?|mesada|aguinaldo|bono|ventas?)\b/;
const EVENT_KW = /\b(?:tengo\s+que|tenemos\s+que|hay\s+que|debo|tengo|tenemos|recuerdame|recordarme|recordar|acuerdate|acordarme|no\s+olvidar|no\s+me\s+olvide|anota\s+que|agenda|agendame|agendar|reunion|cita|hora\s+(?:al|a\s+la|con|en|medica|del|de)|control|examen|prueba|entrevista|vuelo|cumpleanos|aniversario|matrimonio|vence|vencimiento|junta|clase|turno|evento)\b/;
const HABIT_VERB = /\b(?:hice\s+(?:ejercicio|deporte|yoga|pilates|mi\s+rutina|la\s+rutina)|fui\s+al\s+(?:gym|gimnasio|gim)|fui\s+a\s+(?:correr|trotar|caminar|nadar|entrenar)|sali\s+a\s+(?:correr|trotar|caminar|pedalear|andar\s+en\s+bici)|entrene|medite|lei|corri|trote|camine|nade|estudie|practique|tome\s+(?:agua|mis\s+vitaminas|las\s+vitaminas)|dormi\s+(?:bien|ocho|siete|\d)|cumpli|ande\s+en\s+bici|pedalee|cocine|ahorre|escribi)\b/;
const HABIT_NEG = /\bno\s+(?:fui|hice|alcance|pude|lei|medite|corri|entrene|camine|estudie|tome|cumpli|dormi|sali)\b/;

const HABIT_NAMES: [RegExp, string][] = [
  [/fui\s+al\s+(?:gym|gimnasio|gim)/, "Ir al gimnasio"], [/hice\s+(?:ejercicio|deporte|mi\s+rutina|la\s+rutina)|entrene/, "Hacer ejercicio"],
  [/yoga/, "Yoga"], [/pilates/, "Pilates"], [/medite/, "Meditar"], [/\blei\b/, "Leer"], [/corri|trote|a\s+(?:correr|trotar)/, "Correr"],
  [/camine|a\s+caminar/, "Caminar"], [/nade|a\s+nadar/, "Nadar"], [/estudie/, "Estudiar"], [/practique/, "Practicar"],
  [/tome\s+agua/, "Tomar agua"], [/vitaminas/, "Tomar vitaminas"], [/dormi/, "Dormir bien"], [/bici|pedale/, "Andar en bici"],
  [/cocine/, "Cocinar"], [/ahorre/, "Ahorrar"], [/escribi/, "Escribir"],
];

const EXPENSE_CATS: [ExpenseCategory, RegExp][] = [
  ["salud", /\b(?:farmacia|cruz\s+verde|salcobrand|ahumada|remedios?|medicamentos?|doctor|medico|consulta|dentista|isapre|fonasa|examen(?:es)?|kine|kinesiologo|psicologo|clinica|hospital|lentes|optica|vacuna|bono\s+fonasa)\b/],
  ["hogar", /\b(?:arriendo|dividendo|luz|enel|cge|cuenta\s+del?\s+agua|aguas\s+andinas|esval|gas|metrogas|lipigas|abastible|gasco|internet|vtr|movistar|entel|wom|claro|plan\s+del?\s+celular|gastos\s+comunes|condominio|contribuciones|muebles?|sodimac|easy|homecenter|ferreteria|aseo|detergente|nana|lavanderia|mascota|veterinari[oa]|perro|gato)\b/],
  ["educacion", /\b(?:universidad|colegio|jardin\s+infantil|matricula|mensualidad|arancel|curso|clases?|libros?|cuadernos?|utiles|preu|preuniversitario|diplomado|udemy|platzi|duolingo|fotocopias)\b/],
  ["alimentacion", /\b(?:supermercado|super|lider|jumbo|unimarc|tottus|santa\s+isabel|acuenta|ekono|almacen|negocio\s+de\s+la\s+esquina|feria|verduras?|frutas?|pan|panaderia|carniceria|almuerzo|almorce|once|desayuno|desayune|cena|cene|comida|completos?|sopaipillas?|empanadas?|sushi|pizzas?|hamburguesas?|mcdonalds?|burger|kfc|rappi|pedidos\s?ya|uber\s+eats|cafe|cafecito|starbucks|juan\s+valdez|colacion|choripan|churrasco|mercaderia|bebidas?|helados?|picoteo|delivery|restaurant|restoran|minimarket)\b/],
  ["transporte", /\b(?:bencina|combustible|petroleo|diesel|copec|shell|petrobras|aramco|uber|didi|cabify|indriver|taxi|colectivo|micro|metro|bip|pasajes?|peajes?|tag|autopista|estacionamiento|parking|bus|buses|tren|efe|avion|vuelo|mecanico|neumaticos?|revision\s+tecnica|permiso\s+de\s+circulacion|auto|moto|scooter)\b/],
  ["entretenimiento", /\b(?:cine|cinemark|cineplanet|netflix|spotify|disney|hbo|prime\s+video|youtube|carrete|copete|copetes|chelas?|cervezas?|piscolas?|pisco|vino|bar|disco|concierto|entradas?|juegos?|playstation|xbox|steam|nintendo|estadio|partido|panorama|bowling|karaoke|tinder)\b/],
  ["compras", /\b(?:ropa|poleras?|pantalon(?:es)?|zapatillas|zapatos|chaqueta|polerón|poleron|falabella|ripley|paris|hites|la\s+polar|zara|mercado\s?libre|aliexpress|amazon|shein|temu|celular|audifonos|regalos?|mall|tienda|perfume|maquillaje|accesorios)\b/],
];
const INCOME_CATS: [IncomeCategory, RegExp][] = [
  ["reembolso", /\b(?:me\s+devolvieron|me\s+devolvio|devolucion|reembolso|me\s+reembolsaron|(?:lo\s+)?que\s+(?:me|le)\s+debia|me\s+pagaron\s+la\s+deuda|me\s+pago\s+la\s+deuda)\b/],
  ["regalo", /\b(?:me\s+regalaron|me\s+regalo|regalo|mesada|cumpleanos|aguinaldo\s+de\s+mi)\b/],
  ["sueldo", /\b(?:sueldo|remuneracion|liquidacion|salario|me\s+pagaron\s+el\s+mes|aguinaldo|bono)\b/],
  ["inversiones", /\b(?:acciones|fondos?\s+mutuos?|fintual|racional|intereses|deposito\s+a\s+plazo|cripto|bitcoin|dividendos|rentabilidad)\b/],
  ["negocio", /\b(?:vendi|vendimos|ventas?|negocio|emprendimiento|pedidos?|clientes?\s+de\s+la\s+tienda)\b/],
  ["freelance", /\b(?:freelance|pega|pololo|pololito|cachuelo|proyecto|cliente|honorarios|boleta|trabajo\s+extra|clases\s+particulares|turno\s+extra|propinas?)\b/],
];

function eventKindOf(f: string, hasAmount: boolean): EventKind {
  if (/\b(?:cumpleanos|aniversario|matrimonio|graduacion|feriado|viaje|vuelo|vacaciones)\b/.test(f)) return "fecha";
  if (hasAmount || /\b(?:pagar|pago\s+de|cuota|vence|vencimiento|cuenta\s+de|deuda|transferir|arriendo|dividendo)\b/.test(f)) return "pago";
  return "recordatorio";
}

// ---------------------------------------------------------------------------
// Hábitos: reconocer los del usuario por su nombre
// ---------------------------------------------------------------------------
const CANON: Record<string, string> = {
  fui: "ir", ir: "ir", voy: "ir", fuimos: "ir", gym: "gimna", gim: "gimna", gimnasio: "gimna",
  entrene: "ejerc", entrenar: "ejerc", entrenamiento: "ejerc", ejercicio: "ejerc", ejercicios: "ejerc", deporte: "ejerc", rutina: "ejerc",
  hice: "hacer", hacer: "hacer", hago: "hacer", lei: "leer", leer: "leer", lectura: "leer",
  medite: "medit", meditar: "medit", meditacion: "medit", corri: "corre", correr: "corre", trote: "corre", trotar: "corre", running: "corre",
  camine: "camin", caminar: "camin", caminata: "camin", estudie: "estud", estudiar: "estud", estudio: "estud",
  tome: "tomar", tomar: "tomar", dormi: "dormi", dormir: "dormi", nade: "nadar", nadar: "nadar", natacion: "nadar",
  escribi: "escri", escribir: "escri", ordene: "orden", ordenar: "orden", limpie: "limpi", limpiar: "limpi",
  practique: "pract", practicar: "pract", bici: "bici", bicicleta: "bici", pedalee: "bici", pedalear: "bici",
  cocine: "cocin", cocinar: "cocin", ahorre: "ahorr", ahorrar: "ahorr", vitaminas: "vitam", vitamina: "vitam",
};
const GENERIC = new Set(["ir", "hacer", "tomar", "tener", "dar", "salir"]);
const STOP = new Set(["el", "la", "los", "las", "un", "una", "unos", "unas", "al", "del", "de", "a", "en", "y", "e", "o", "por", "para", "con", "mi", "mis", "me", "se", "lo", "le", "que", "minutos", "min", "horas", "hora", "dia", "diario", "diaria", "todos", "los", "dias", "veces", "litros", "litro", "paginas", "km", "pasos"]);
const stems = (s: string) =>
  fold(s).split(/[^a-z]+/).filter((w) => w && !STOP.has(w) && !/^\d/.test(w)).map((w) => CANON[w] ?? w.slice(0, 5));

function matchHabit(f: string, habits: HabitRef[]): HabitRef | null {
  const have = new Set(stems(f));
  let best: { h: HabitRef; score: number } | null = null;
  for (const h of habits) {
    const hs = [...new Set(stems(h.name))];
    if (!hs.length) continue;
    const hit = hs.filter((x) => have.has(x));
    if (!hit.length) continue;
    if (hit.every((x) => GENERIC.has(x)) && hs.some((x) => !GENERIC.has(x))) continue;
    const score = hit.length / hs.length;
    if (score >= 0.5 && (!best || score > best.score)) best = { h, score };
  }
  return best?.h ?? null;
}

// ---------------------------------------------------------------------------
// División del texto en acciones
// ---------------------------------------------------------------------------
const START_ACTION = new RegExp(
  "^(?:(?:me|le|les|nos|se|ahi|hoy|ayer|despues|tambien|igual|y)\\s+)*(?:" +
  [
    "gaste", "pague", "compre", "eche", "cargue", "recargue", "invite", "almorce", "cene", "desayune", "tome", "pedi", "costo", "salio",
    "pagaron", "pago", "depositaron", "transfirieron", "transfirio", "llego", "llegaron", "recibi", "gane", "cobre", "vendi", "devolvieron",
    "devolvio", "regalaron", "dieron", "dio", "abonaron", "cayo", "fui", "hice", "corri", "camine", "entrene", "medite", "lei", "estudie",
    "nade", "trote", "practique", "dormi", "cumpli", "sali", "tengo", "tenemos", "hay que", "debo", "recuerdame", "anota", "agenda",
    "manana", "pasado manana", "el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)", "el \\d{1,2}\\b", "a las",
  ].join("|") + ")\\b",
);
const STARTS_WITH_AMOUNT = /^(?:\$?\d[\d.,]*\s*(?:k|mil|lucas?|pesos)?\b|(?:una?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cincuenta|cien|media|medio)\s+(?:lucas?|mil|gambas?|quinas?|palos?))/;

function splitText(text: string): string[] {
  const f = fold(text);
  // 1) Puntuación fuerte y conectores ("después", "además", "también"…)
  const cuts: number[] = [0];
  const strong = /[.;!?\n]+(?=\s|$)|,\s+|\s+(?:y\s+)?(?:despues|luego|ademas|tambien|aparte|por\s+ultimo|finalmente|mas\s+encima|y\s+por\s+otro\s+lado)\s+/g;
  let m: RegExpExecArray | null;
  const pieces: [number, number][] = [];
  while ((m = strong.exec(f))) { pieces.push([cuts[cuts.length - 1], m.index]); cuts.push(m.index + m[0].length); }
  pieces.push([cuts[cuts.length - 1], f.length]);

  // 2) " y " solo si lo que viene después es otra acción
  const out: string[] = [];
  for (const [s, e] of pieces) {
    const seg = f.slice(s, e);
    let last = 0;
    const re = /\s+(?:y|e)\s+/g;
    while ((m = re.exec(seg))) {
      const left = seg.slice(last, m.index).trim();
      const right = seg.slice(m.index + m[0].length);
      const lastWord = left.split(/\s+/).pop() ?? "";
      if (!left || TENS.has(lastWord) || /^(?:media|medio|cuarto)\b/.test(right)) continue;
      const money = (x: string) => /\$?\d[\d.,]{2,}|\b\d+\s*(?:k|mil|lucas?)\b|\b(?:lucas?|gambas?|quinas?|palos?|mil)\b/.test(x);
      if (START_ACTION.test(right) || STARTS_WITH_AMOUNT.test(right) || (money(left) && money(right.split(/\s+y\s+/)[0]))) {
        out.push(text.slice(s + last, s + m.index));
        last = m.index + m[0].length;
      }
    }
    out.push(text.slice(s + last, e));
  }
  return out.flatMap(splitAtVerbs).map((x) => x.trim()).filter((x) => x.replace(/[^\p{L}\p{N}]/gu, "").length > 0);
}

/**
 * Sin comas ("gasté 5.000 en Uber me pagaron el sueldo mañana a las 10 tengo dentista"):
 * corta antes de un verbo que empieza otra acción, si lo anterior ya era una acción.
 */
const NEW_ACTION = /\s+(?:me\s+(?:pagaron|depositaron|transfirieron|transfirio|llego|llegaron|devolvieron|devolvio|regalaron|abonaron)|recibi|gane|cobre|vendi|gaste|pague|compre|eche|cargue|fui|hice|lei|medite|corri|entrene|camine|estudie|nade|trote|tengo|tenemos|recuerdame|hay\s+que|pasado\s+manana|manana)\b/g;
const HAS_ACTION = /\$?\d[\d.,]{2,}|\b\d+\s*(?:k|mil|lucas?)\b|\b(?:lucas?|mil)\b/;
function splitAtVerbs(piece: string): string[] {
  const f = fold(piece);
  const out: string[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  NEW_ACTION.lastIndex = 0;
  while ((m = NEW_ACTION.exec(f))) {
    const left = f.slice(last, m.index);
    const word = m[0].trim();
    if (word.startsWith("manana") && /(?:\b(?:de|en|por)\s+la|\besta|\bpasado)\s*$/.test(left)) continue;
    const isAction = HAS_ACTION.test(left) || EXP_STRONG.test(left) || INC_STRONG.test(left) || HABIT_VERB.test(left) || EVENT_KW.test(left);
    if (!isAction) continue;
    out.push(piece.slice(last, m.index));
    last = m.index + m[0].length - word.length;
  }
  out.push(piece.slice(last));
  return out;
}

/**
 * Una frase con varios montos son varias acciones, aunque no haya comas ni "y"
 * (el dictado del iPhone casi nunca pone comas):
 *   "gasté 12.000 en la Copec 5.000 en Uber"      → monto antes de la descripción
 *   "gasté en la Copec 12.000 en el Uber 5.000"   → monto después de la descripción
 */
const LEAD_FILLER = /\b(?:hoy|ayer|anteayer|manana|me|nos|le|se|y|e|tambien|ademas|despues|luego|igual|gaste|gastamos|pague|pagamos|compre|compramos|eche|cargue|recargue|invite|tome|pedi|pagaron|pago|depositaron|transfirieron|transfirio|recibi|gane|cobre|vendi|devolvieron|regalaron|dieron|dio|llego|salio|costo|tengo\s+que|hay\s+que|debo|unos|unas|como|cerca\s+de)\b/g;
function splitByAmounts(piece: string, lucasContext: boolean): string[] {
  const c = new Clause(piece);
  takeTime(c);
  takeDate(c);
  const spans: Amount[] = [];
  for (let a = takeAmount(c, lucasContext); a; a = takeAmount(c, lucasContext)) spans.push(a);
  if (spans.length < 2) return [piece];
  spans.sort((x, y) => x.s - y.s);
  const lead = fold(piece.slice(0, spans[0].s)).replace(LEAD_FILLER, " ");
  const descBefore = cleanText(lead).length > 0;
  const cuts = descBefore
    ? spans.slice(0, -1).map((a) => a.e) // cortar justo después de cada monto (menos el último)
    : spans.slice(1).map((a) => a.s); // cortar justo antes de cada monto (menos el primero)
  const out: string[] = [];
  let from = 0;
  for (const cut of cuts) { out.push(piece.slice(from, cut)); from = cut; }
  out.push(piece.slice(from));
  return out.map((x) => x.trim()).filter((x) => x.replace(/[^\p{L}\p{N}]/gu, "").length > 0);
}

// ---------------------------------------------------------------------------
// Descripción limpia
// ---------------------------------------------------------------------------
const EDGE_WORDS = new Set(["en", "de", "del", "por", "para", "el", "la", "los", "las", "un", "una", "unos", "unas", "al", "que", "y", "e", "con", "a", "me", "le", "se", "lo", "nos", "mi", "mis", "su", "sus", "es", "son", "sera", "hay", "como", "ya", "po", "igual", "onda", "o", "total"]);
function cleanText(raw: string): string {
  let words = raw.replace(/[“”"¿?¡!.,;:]+/g, " ").split(/\s+/).filter(Boolean);
  while (words.length && EDGE_WORDS.has(fold(words[0]))) words = words.slice(1);
  while (words.length && EDGE_WORDS.has(fold(words[words.length - 1]))) words = words.slice(0, -1);
  const s = words.join(" ");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------
let seq = 0;
export const newId = () => `d${Date.now().toString(36)}${(seq++).toString(36)}`;

export function blankDraft(type: ItemType, today: string): Draft {
  return {
    id: newId(), type, source: "", amount: null, description: "", expenseCategory: "otros", incomeCategory: "otros",
    date: today, time: null, eventKind: "recordatorio", notes: "", habitId: null, habitName: "",
  };
}

export function parseDay(text: string, opts: { habits: HabitRef[]; today: string }): ParseResult {
  const { habits, today } = opts;
  const items: Draft[] = [];
  const ignored: string[] = [];
  const lucasContext = /\b(?:lucas?|mil|k)\b/.test(fold(text));
  let prev = null as { type: ItemType; spec: DateSpec | null; cat?: string } | null;

  for (const piece of splitText(text).flatMap((p) => splitByAmounts(p, lucasContext))) {
    const c = new Clause(piece);
    const f = c.f;
    const time = takeTime(c);
    const spec = takeDate(c);
    const amount = takeAmount(c, lucasContext);
    const has = amount !== null;
    const future = isFutureSpec(spec, today) || (!spec && prev?.type === "event" && !!prev.spec);

    const expStrong = EXP_STRONG.test(f), expWeak = EXP_WEAK.test(f) && has;
    const incStrong = INC_STRONG.test(f), incWeak = INC_WEAK.test(f) && has;
    const eventKw = EVENT_KW.test(f);
    const habitHit = !has ? matchHabit(f, habits) : null;
    const habitVerb = !has && HABIT_VERB.test(f);

    let type: ItemType | null = null;
    if (eventKw && !incStrong && !expStrong) type = "event";
    else if (incStrong) type = "income";
    else if (expStrong || expWeak) type = "expense";
    else if (incWeak) type = "income";
    else if ((time || future) && !habitHit) type = "event";
    else if (habitHit || habitVerb) type = HABIT_NEG.test(f) ? null : "habit";
    else if (has) type = prev && (prev.type === "expense" || prev.type === "income") ? prev.type : "expense";
    const inherited: boolean = has && !expStrong && !expWeak && !incStrong && !incWeak && prev?.type === type;

    if (!type) { ignored.push(piece); continue; }

    // Una acción sin fecha propia hereda la de la anterior ("ayer gasté… y 3 lucas en…").
    const effSpec: DateSpec | null = spec ?? (prev && prev.spec && (prev.type === type || (type === "event" && prev.type === "event")) ? prev.spec : null);
    const date = resolveDate(effSpec, today, type === "event");

    // Quita verbos y muletillas para dejar una descripción limpia.
    c.takeAll(/\b(?:me|nos|le)\s+(?:gaste|pagaron|pago|depositaron|deposito|transfirieron|transfirio|abonaron|abono|devolvieron|devolvio|regalaron|regalo|reembolsaron|dieron|dio|llego|llegaron|cayo|cayeron|pasaron|paso|prestaron|costo|salio|transferi|pase|di)\b/g);
    if (type === "expense") c.takeAll(/\b(?:me\s+)?(?:gaste|gastamos|pague|pagamos|compre|compramos|eche|echamos|cargue|recargue|cancele|transferi|done|aporte|preste|arrende|costo|costaron|salio|salieron|di|gasto|pago)\b/g);
    if (type === "income") c.takeAll(/\b(?:recibi|recibimos|gane|ganamos|cobre|cobramos|vendi|vendimos)\b/g);
    if (type === "event") c.takeAll(/\b(?:tengo\s+que|tenemos\s+que|hay\s+que|debo|tengo|tenemos|recuerdame|recordarme|acuerdate\s+de|acordarme\s+de|no\s+olvidar|no\s+me\s+olvide\s+de|anota\s+que|agendame|agenda|agendar)\b/g);
    c.takeAll(/\b(?:aprox(?:imadamente)?|mas\s+o\s+menos|como\s+que|cachai|weon|wn|hueon|po)\b/g);
    const MEALS: Record<string, string> = { almorce: "Almuerzo", cene: "Cena", desayune: "Desayuno", "tome once": "Once" };
    const descRaw = cleanText(c.rest());
    const desc = MEALS[fold(descRaw)] ?? descRaw.replace(/^(Almorcé|Cené|Desayuné)\s+/i, (m) => MEALS[fold(m.trim())] + ": ");

    const d: Draft = { ...blankDraft(type, today), source: piece, date };
    if (type === "expense") {
      d.amount = amount?.value ?? null;
      d.expenseCategory = EXPENSE_CATS.find(([, re]) => re.test(f))?.[0] ?? (inherited && prev?.cat ? (prev.cat as ExpenseCategory) : "otros");
      d.description = desc || "Gasto";
    } else if (type === "income") {
      d.amount = amount?.value ?? null;
      d.incomeCategory = INCOME_CATS.find(([, re]) => re.test(f))?.[0] ?? (inherited && prev?.cat ? (prev.cat as IncomeCategory) : "otros");
      d.description = desc || (d.incomeCategory === "sueldo" ? "Sueldo" : "Ingreso");
    } else if (type === "event") {
      d.time = time;
      d.amount = amount?.value ?? null;
      d.eventKind = eventKindOf(f, has);
      d.description = desc || "Recordatorio";
    } else {
      const hit = habitHit ?? matchHabit(f, habits);
      d.habitId = hit?.id ?? null;
      d.habitName = hit?.name ?? HABIT_NAMES.find(([re]) => re.test(f))?.[1] ?? cleanText(piece);
    }
    items.push(d);
    prev = { type, spec: effSpec, cat: type === "expense" ? d.expenseCategory : type === "income" ? d.incomeCategory : undefined };
  }
  return { items, ignored };
}
