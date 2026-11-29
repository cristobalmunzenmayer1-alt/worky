import type { SupabaseClient } from "@supabase/supabase-js";

/** Lee todas las filas de una tabla paginando de a 1000 (límite por defecto de PostgREST). */
export async function fetchAll<T>(
  supabase: SupabaseClient,
  table: string,
  order: { column: string; ascending?: boolean } = { column: "created_at", ascending: false },
): Promise<T[]> {
  const pageSize = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(order.column, { ascending: order.ascending ?? false })
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < pageSize) break;
  }
  return out;
}
