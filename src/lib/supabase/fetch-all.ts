import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type QueryFilter = (q: any) => any;

/** Lee todas las filas que cumplen el filtro, paginando de a 1000 (límite de PostgREST). */
export async function fetchAll<T>(
  supabase: SupabaseClient,
  table: string,
  order: { column: string; ascending?: boolean } = { column: "created_at", ascending: false },
  filter?: QueryFilter,
): Promise<T[]> {
  const pageSize = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    let q = supabase.from(table).select("*");
    if (filter) q = filter(q);
    const { data, error } = await q
      .order(order.column, { ascending: order.ascending ?? false })
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < pageSize) break;
  }
  return out;
}
