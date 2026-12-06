"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { REF_KEY, cleanRef } from "@/lib/referral";

/**
 * Si la persona llegó con un enlace de invitación y se registró con Google/Apple,
 * asocia la invitación a su cuenta nueva (la base de datos valida que sea nueva y no propia).
 */
export function ClaimReferral() {
  useEffect(() => {
    let code: string | null = null;
    try { code = cleanRef(localStorage.getItem(REF_KEY)); } catch { return; }
    if (!code) return;
    createClient().rpc("claim_referral", { p_code: code }).then(({ data, error }) => {
      if (error || data === "sin_sesion") return;
      try { localStorage.removeItem(REF_KEY); } catch { /* nada */ }
    });
  }, []);
  return null;
}
