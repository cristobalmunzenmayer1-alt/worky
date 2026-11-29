import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subscription } from "./types";
import { trialDays } from "./env";
import { computeAccess, type AccessState } from "./access";

export type { AccessState };

export async function getAccess(supabase: SupabaseClient, userId: string, userCreatedAt: string): Promise<AccessState> {
  const { data } = await supabase.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  return computeAccess((data ?? null) as Subscription | null, userCreatedAt, trialDays());
}
