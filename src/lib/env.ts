/** Lectura centralizada de variables de entorno. Nunca exporta valores secretos al cliente. */

export function publicEnv() {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, ""),
  };
}

export function isSupabaseConfigured() {
  const { supabaseUrl, supabaseAnonKey } = publicEnv();
  return Boolean(supabaseUrl && supabaseAnonKey);
}

/** Estado de integraciones (solo booleanos, seguro para mostrar en la UI). Solo servidor. */
export function integrationStatus() {
  return {
    supabase: isSupabaseConfigured(),
    email: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
  };
}

export function trialDays() {
  const n = Number(process.env.TRIAL_DAYS ?? 7);
  return Number.isFinite(n) && n >= 0 ? n : 7;
}
