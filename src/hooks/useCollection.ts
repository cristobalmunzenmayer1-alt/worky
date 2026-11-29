"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchAll, type QueryFilter } from "@/lib/supabase/fetch-all";

type Row = { id: string };

/**
 * CRUD genérico sobre una tabla del usuario. La seguridad la garantiza RLS en la
 * base de datos: aunque se manipule el cliente, solo se accede a filas propias.
 */
export function useCollection<T extends Row>(
  table: string,
  order: { column: string; ascending?: boolean } = { column: "created_at" },
  /** Filtro opcional en el servidor; `filterKey` debe cambiar cuando cambie el filtro. */
  filter?: { apply: QueryFilter; key: string },
) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const orderKey = `${order.column}:${order.ascending ? "asc" : "desc"}:${filter?.key ?? ""}`;

  const reload = useCallback(async () => {
    try {
      const data = await fetchAll<T>(createClient(), table, order, filter?.apply);
      setRows(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar los datos");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, orderKey]);

  useEffect(() => { void reload(); }, [reload]);

  const insert = useCallback(async (values: Partial<T>) => {
    const { data, error } = await createClient().from(table).insert(values as Record<string, unknown>).select().single();
    if (error) throw new Error(translateError(error.message));
    await reload();
    return data as T;
  }, [table, reload]);

  const update = useCallback(async (id: string, values: Partial<T>) => {
    const { error } = await createClient().from(table).update(values as Record<string, unknown>).eq("id", id);
    if (error) throw new Error(translateError(error.message));
    await reload();
  }, [table, reload]);

  const remove = useCallback(async (id: string) => {
    const prev = rows;
    setRows((r) => r.filter((x) => x.id !== id));
    const { error } = await createClient().from(table).delete().eq("id", id);
    if (error) { setRows(prev); throw new Error(translateError(error.message)); }
  }, [table, rows]);

  return { rows, loading, error, reload, insert, update, remove };
}

export function translateError(msg: string) {
  if (/duplicate key|unique/i.test(msg)) return "Ya existe un registro igual.";
  if (/row-level security/i.test(msg)) return "No tienes permiso para realizar esta acción.";
  if (/check constraint/i.test(msg)) return "Revisa los valores ingresados.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Sin conexión. Inténtalo de nuevo.";
  return msg;
}
