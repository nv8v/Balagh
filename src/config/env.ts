export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export type ConfigProblem = "missing" | "privileged_key";

/** True when the key grants privileged access and must never reach a browser. */
export function isPrivilegedKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: string };
    return claims.role === "service_role";
  } catch {
    return false;
  }
}

export function readSupabaseConfig(env: Partial<Record<string, string>>): { config: SupabaseConfig } | { problem: ConfigProblem } {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return { problem: "missing" };
  if (isPrivilegedKey(anonKey)) return { problem: "privileged_key" };
  return { config: { url, anonKey } };
}

export const supabaseEnv = readSupabaseConfig(import.meta.env);
