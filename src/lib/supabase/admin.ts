import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con service role: omite RLS. Usar SOLO en el servidor y solo para
 * operaciones que el usuario no debe poder hacer por sí mismo (p. ej. actualizar
 * suscripciones a partir de webhooks verificados).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
