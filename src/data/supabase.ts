import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/config/env";
import type { Database } from "./database.types";

export type BalaghClient = SupabaseClient<Database>;

/** Null when the app is not configured; the UI then shows setup instructions instead of failing. */
export const supabase: BalaghClient | null =
  "config" in supabaseEnv
    ? createClient<Database>(supabaseEnv.config.url, supabaseEnv.config.anonKey, {
        auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

export function db(): BalaghClient {
  if (!supabase) throw new Error("supabase_not_configured");
  return supabase;
}

export const REPORT_IMAGES_BUCKET = "report-images";
