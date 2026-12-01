"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CircleCheck, FileSpreadsheet, Info, Upload } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, Field, PageHeader, Select, Spinner, cn } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories";
import { dayLabel } from "@/lib/dates";
import { money } from "@/lib/format";
import {
  detectColumns, hashMovement, patternFor, readWorkbook, suggestCategory, toMovements,
  type ColumnMap, type Movement, type ParsedSheet, type Rule,
} from "@/lib/cartola";

type Step = "upload" | "map" | "review" | "done";
type Filter = "todos" | "gastos" | "ingresos" | "omitidos";

export function ImportView() {
  const [step, setStep] = useState<Step>("upload");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [creditCard, setCreditCard] = useState(false);
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [items, setItems] = useState<Movement[]>([]);
  const [filter, setFilter] = useState<Filter>("todos");
  const [result, setResult] = useState<{ expenses: number; incomes: number; total: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function loadRules(): Promise<Rule[]> {
    const { data } = await createClient().from("category_rules").select("kind, pattern, category");
    const r = (data ?? []) as Rule[];
    setRules(r);
    return r;
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null); setBusy("Leyendo tu cartola…"); setFileName(file.name);
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error("El archivo es demasiado grande (máximo 15 MB).");
      const [rows, r] = await Promise.all([readWorkbook(file), loadRules()]);
      if (!rows.length) throw new Error("El archivo está vacío o no se pudo leer.");
      const parsed = detectColumns(rows);
      setSheet(parsed);
      if (!parsed.map) {
        // No se reconoció el formato: el usuario indica las columnas.
        const guessHeader = Math.max(0, rows.findIndex((row) => (row ?? []).filter((c) => c !== null && c !== "").length >= 3));
        setSheet({ ...parsed, headerRow: guessHeader, headers: (rows[guessHeader] ?? []).map((c) => String(c ?? "")) });
        setMap({ date: -1, description: -1 });
        setStep("map");
      } else {
        setMap(parsed.map);
        await buildPreview(parsed, parsed.map, r);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos leer el archivo. Prueba descargándolo en formato Excel o CSV.");
    } finally { setBusy(null); }
  }

  async function buildPreview(s: ParsedSheet, m: ColumnMap, r: Rule[] = rules, cc = creditCard) {
    setBusy("Ordenando tus movimientos…");
    const list = toMovements(s, m, { allExpenses: cc, rules: r });
    if (!list.length) {
      setError("No encontramos movimientos con fecha y monto. Revisa que el archivo sea la cartola de movimientos o indica las columnas manualmente.");
      setStep("map"); setBusy(null); return;
    }
    for (const it of list) it.hash = await hashMovement(it);
    // Marca los que ya fueron importados antes.
    const sb = createClient();
    const hashes = list.map((x) => x.hash!);
    const existing = new Set<string>();
    for (let i = 0; i < hashes.length; i += 150) {
      const chunk = hashes.slice(i, i + 150);
      const [e, inc] = await Promise.all([
        sb.from("expenses").select("import_hash").in("import_hash", chunk),
        sb.from("incomes").select("import_hash").in("import_hash", chunk),
      ]);
      [...(e.data ?? []), ...(inc.data ?? [])].forEach((x) => existing.add(x.import_hash as string));
    }
    list.forEach((x) => { if (existing.has(x.hash!)) { x.duplicate = true; x.selected = false; } });
    setItems(list); setFilter("todos"); setStep("review"); setBusy(null);
  }

  const update = (key: string, patch: Partial<Movement>) =>
    setItems((xs) => xs.map((x) => {
      if (x.key !== key) return x;
      const next = { ...x, ...patch };
      if (patch.kind && patch.kind !== x.kind) next.category = suggestCategory(x.raw, patch.kind, rules);
      return next;
    }));

  const selected = items.filter((x) => x.selected);
  const totals = useMemo(() => ({
    expenses: selected.filter((x) => x.kind === "expense"),
    incomes: selected.filter((x) => x.kind === "income"),
    omitted: items.filter((x) => !x.selected),
    duplicates: items.filter((x) => x.duplicate).length,
  }), [items, selected]);
  const shown = items.filter((x) =>
    filter === "todos" ? true : filter === "gastos" ? x.selected && x.kind === "expense" : filter === "ingresos" ? x.selected && x.kind === "income" : !x.selected);

  async function doImport() {
    if (!selected.length) return;
    setBusy("Importando…"); setError(null);
    try {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
      const row = (x: Movement) => ({ user_id: user.id, amount: x.amount, category: x.category, description: x.description, date: x.date, source: "cartola", import_hash: x.hash });
      const exp = selected.filter((x) => x.kind === "expense").map(row);
      const inc = selected.filter((x) => x.kind === "income").map(row);
      for (let i = 0; i < exp.length; i += 400) {
        const { error } = await sb.from("expenses").upsert(exp.slice(i, i + 400), { onConflict: "user_id,import_hash", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
      for (let i = 0; i < inc.length; i += 400) {
        const { error } = await sb.from("incomes").upsert(inc.slice(i, i + 400), { onConflict: "user_id,import_hash", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
      // Aprende de las categorías que el usuario corrigió.
      const learned = new Map<string, Rule>();
      selected.filter((x) => x.category !== x.suggested).forEach((x) => {
        const pattern = patternFor(x.raw);
        if (pattern.length >= 3) learned.set(`${x.kind}|${pattern}`, { kind: x.kind, pattern, category: x.category });
      });
      if (learned.size) {
        await sb.from("category_rules").upsert([...learned.values()].map((r) => ({ ...r, user_id: user.id })), { onConflict: "user_id,kind,pattern" });
      }
      setResult({ expenses: exp.length, incomes: inc.length, total: selected.length });
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos importar los movimientos.");
    } finally { setBusy(null); }
  }

  const reset = () => { setStep("upload"); setItems([]); setSheet(null); setMap(null); setResult(null); setError(null); if (inputRef.current) inputRef.current.value = ""; };

  return (
    <>
      <PageHeader title="Importar cartola" description="Sube la cartola de tu banco y WORKY registra tus gastos e ingresos por ti." />
      {error && <div className="mb-5"><Alert tone="negative">{error}</Alert></div>}

      {step === "upload" && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Card className="p-6">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); void onFile(e.dataTransfer.files?.[0]); }}
              className={cn("flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line-strong bg-canvas px-6 py-14 text-center transition hover:border-ink", busy && "pointer-events-none opacity-60")}>
              {busy ? <Spinner className="size-8 text-muted" /> : <div className="grid size-14 place-items-center rounded-2xl bg-ink text-white"><Upload className="size-6" /></div>}
              <div className="mt-4 text-[17px] font-semibold">{busy ?? "Sube tu cartola"}</div>
              <div className="mt-1 text-sm text-muted">Arrastra el archivo aquí o haz clic para elegirlo · Excel (.xls, .xlsx) o CSV</div>
              <input ref={inputRef} type="file" className="sr-only" accept=".xls,.xlsx,.csv,.txt,.html,.htm" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Archivo de cartola" />
            </label>
            <label className="mt-5 flex items-start gap-3 text-sm text-ink-2">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#111113]" checked={creditCard} onChange={(e) => setCreditCard(e.target.checked)} />
              <span>Es la cartola de una <b className="text-ink">tarjeta de crédito</b> (todos los montos son compras).</span>
            </label>
            <p className="mt-4 flex items-start gap-2 text-xs text-muted"><Info className="mt-0.5 size-3.5 shrink-0" />Tu archivo se lee en tu navegador y no se sube a ningún servidor. Solo se guardan los movimientos que confirmes.</p>
          </Card>
          <Card>
            <CardHeader title="Cómo descargar tu cartola" />
            <ol className="space-y-3 p-5 pt-4 text-sm text-ink-2">
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">1</span><span>Entra a la <b className="text-ink">página web</b> de tu banco desde el computador. Muchas apps del celular no permiten descargar Excel.</span></li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">2</span><span>Abre tu cuenta y busca <b className="text-ink">Movimientos</b> o <b className="text-ink">Cartola</b>.</span></li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">3</span><span>Elige el período y pulsa <b className="text-ink">Descargar</b> o <b className="text-ink">Exportar a Excel</b>.</span></li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">4</span><span>Sube ese archivo aquí. Puedes subir la misma cartola de nuevo: WORKY no duplica movimientos.</span></li>
            </ol>
          </Card>
        </div>
      )}

      {step === "map" && sheet && map && (
        <MapColumns sheet={sheet} map={map} onCancel={reset}
          onConfirm={(m, headerRow) => { const s = { ...sheet, headerRow }; setSheet(s); setMap(m); setError(null); void buildPreview(s, m); }} />
      )}

      {step === "review" && (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Card className="p-4"><div className="flex items-center gap-1.5 text-[13px] text-muted"><ArrowDownRight className="size-3.5" />Gastos</div><div className="mt-1 text-xl font-semibold tabular">{totals.expenses.length} · {money(totals.expenses.reduce((a, x) => a + x.amount, 0))}</div></Card>
            <Card className="p-4"><div className="flex items-center gap-1.5 text-[13px] text-muted"><ArrowUpRight className="size-3.5" />Ingresos</div><div className="mt-1 text-xl font-semibold tabular text-positive">{totals.incomes.length} · {money(totals.incomes.reduce((a, x) => a + x.amount, 0))}</div></Card>
            <Card className="p-4"><div className="text-[13px] text-muted">Omitidos</div><div className="mt-1 text-xl font-semibold tabular">{totals.omitted.length}</div><div className="text-xs text-muted">{totals.duplicates > 0 ? `${totals.duplicates} ya importados antes` : "traspasos y pagos de tarjeta"}</div></Card>
            <Card className="p-4"><div className="text-[13px] text-muted">Archivo</div><div className="mt-1 flex items-center gap-1.5 truncate text-sm font-medium"><FileSpreadsheet className="size-4 shrink-0 text-positive" /><span className="truncate">{fileName}</span></div></Card>
          </div>

          <Card>
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex rounded-[10px] border border-line bg-canvas p-1 text-sm" role="tablist">
                {(["todos", "gastos", "ingresos", "omitidos"] as Filter[]).map((f) => (
                  <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                    className={cn("rounded-lg px-3 py-1.5 capitalize transition", filter === f ? "bg-surface font-medium shadow-soft" : "text-ink-2")}>{f}</button>
                ))}
              </div>
              <span className="text-xs text-muted">Revisa las categorías: WORKY recordará tus cambios para la próxima cartola.</span>
            </div>
            <ul className="divide-y divide-line">
              {shown.length === 0 && <li className="p-8 text-center text-sm text-muted">No hay movimientos en este filtro.</li>}
              {shown.map((x) => (
                <li key={x.key} className={cn("flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center", !x.selected && "bg-canvas/60")}>
                  <label className="flex min-w-0 flex-1 items-center gap-3">
                    <input type="checkbox" className="size-4 shrink-0 accent-[#111113]" checked={x.selected} onChange={(e) => update(x.key, { selected: e.target.checked })} aria-label={`Importar ${x.description}`} />
                    <span className="min-w-0">
                      <span className={cn("block truncate text-sm font-medium", !x.selected && "text-muted")}>{x.description}</span>
                      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        {dayLabel(x.date)}
                        {x.duplicate && <Badge>Ya importado</Badge>}
                        {!x.duplicate && x.excludedReason && <Badge tone="warning">{x.excludedReason}</Badge>}
                      </span>
                    </span>
                  </label>
                  <div className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-2 pl-7 sm:grid-cols-[110px_170px_112px] sm:pl-0">
                    <Select className="h-9 text-[13px]" value={x.kind} onChange={(e) => update(x.key, { kind: e.target.value as Movement["kind"] })} aria-label="Tipo">
                      <option value="expense">Gasto</option><option value="income">Ingreso</option>
                    </Select>
                    <Select className="h-9 text-[13px]" value={x.category} onChange={(e) => update(x.key, { category: e.target.value })} aria-label="Categoría">
                      {(x.kind === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </Select>
                    <span className={cn("whitespace-nowrap text-right text-sm font-semibold tabular", x.kind === "income" && "text-positive")}>{x.kind === "income" ? "+" : "−"}{money(x.amount)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-col-reverse gap-3 border-t border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="ghost" onClick={reset}>Cancelar</Button>
              <Button onClick={doImport} loading={!!busy} disabled={!selected.length}>Importar {selected.length} {selected.length === 1 ? "movimiento" : "movimientos"}</Button>
            </div>
          </Card>
        </>
      )}

      {step === "done" && result && (
        <Card className="flex flex-col items-center p-10 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-positive-soft text-positive"><CircleCheck className="size-7" /></div>
          <h2 className="mt-5 text-xl font-semibold">¡Listo! Importaste {result.total} {result.total === 1 ? "movimiento" : "movimientos"}</h2>
          <p className="mt-1.5 text-sm text-muted">{result.expenses} gastos y {result.incomes} ingresos. Tu dashboard y tu puntaje quincenal ya están actualizados.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/resumen"><Button>Ver mi puntaje</Button></Link>
            <Link href="/gastos"><Button variant="secondary">Ver gastos</Button></Link>
            <Button variant="ghost" onClick={reset}>Importar otra cartola</Button>
          </div>
        </Card>
      )}
    </>
  );
}

/** Paso manual: el usuario indica qué columna es cuál cuando no se reconoce el formato. */
function MapColumns({ sheet, map, onConfirm, onCancel }: {
  sheet: ParsedSheet; map: ColumnMap; onConfirm: (m: ColumnMap, headerRow: number) => void; onCancel: () => void;
}) {
  const [headerRow, setHeaderRow] = useState(Math.max(0, sheet.headerRow));
  const [mode, setMode] = useState<"single" | "split">(map.debit !== undefined ? "split" : "single");
  const [m, setM] = useState<ColumnMap>(map);
  const header = (sheet.rows[headerRow] ?? []).map((c, i) => String(c ?? "").trim() || `Columna ${i + 1}`);
  const width = Math.max(...sheet.rows.slice(headerRow, headerRow + 8).map((r) => (r ?? []).length), header.length);
  const cols = Array.from({ length: width }, (_, i) => header[i] ?? `Columna ${i + 1}`);
  const preview = sheet.rows.slice(headerRow + 1, headerRow + 6);
  const ok = m.date >= 0 && m.description >= 0 && (mode === "single" ? (m.amount ?? -1) >= 0 : (m.debit ?? -1) >= 0 && (m.credit ?? -1) >= 0);
  const sel = (label: string, key: keyof ColumnMap) => (
    <Field label={label}>
      <Select value={m[key] ?? -1} onChange={(e) => setM({ ...m, [key]: Number(e.target.value) })}>
        <option value={-1}>Elegir columna</option>
        {cols.map((c, i) => <option key={i} value={i}>{c}</option>)}
      </Select>
    </Field>
  );
  return (
    <Card>
      <CardHeader title="Indica las columnas de tu cartola" description="No reconocimos el formato automáticamente. Dinos dónde está cada dato." />
      <div className="space-y-5 p-5">
        <Field label="Fila donde están los títulos" hint="La fila que dice Fecha, Descripción, Monto, etc.">
          <Select value={headerRow} onChange={(e) => setHeaderRow(Number(e.target.value))}>
            {sheet.rows.slice(0, 40).map((r, i) => <option key={i} value={i}>Fila {i + 1}: {(r ?? []).filter((c) => c !== null && c !== "").slice(0, 4).join(" · ").slice(0, 60)}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {sel("Fecha", "date")}
          {sel("Descripción", "description")}
        </div>
        <div className="inline-flex rounded-[10px] border border-line bg-canvas p-1 text-sm">
          <button type="button" onClick={() => setMode("single")} className={cn("rounded-lg px-3 py-1.5", mode === "single" && "bg-surface font-medium shadow-soft")}>Una columna de monto</button>
          <button type="button" onClick={() => setMode("split")} className={cn("rounded-lg px-3 py-1.5", mode === "split" && "bg-surface font-medium shadow-soft")}>Cargos y abonos separados</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {mode === "single" ? <>{sel("Monto", "amount")}{sel("Tipo (opcional: cargo/abono)", "type")}</> : <>{sel("Cargos (gastos)", "debit")}{sel("Abonos (ingresos)", "credit")}</>}
        </div>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[560px] text-xs">
            <thead className="bg-canvas"><tr>{cols.map((c, i) => <th key={i} className="px-3 py-2 text-left font-medium text-ink-2">{c}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {preview.map((r, i) => <tr key={i}>{cols.map((_, j) => <td key={j} className="whitespace-nowrap px-3 py-2 text-muted">{r?.[j] instanceof Date ? (r[j] as Date).toLocaleDateString("es-CL") : String(r?.[j] ?? "")}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
          <Button disabled={!ok} onClick={() => {
            const final: ColumnMap = { date: m.date, description: m.description };
            if (mode === "single") { final.amount = m.amount; if ((m.type ?? -1) >= 0) final.type = m.type; }
            else { final.debit = m.debit; final.credit = m.credit; }
            onConfirm(final, headerRow);
          }}>Continuar</Button>
        </div>
      </div>
    </Card>
  );
}
