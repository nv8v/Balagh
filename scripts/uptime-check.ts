/**
 * Synthetic checks for the public site and the Supabase project, run by .github/workflows/uptime.yml.
 * Node built-ins only (runs without `npm ci`). Alerts carry check names, status codes and timings,
 * never response bodies, so no report or personal data can reach the on-call channel.
 */

export interface UptimeConfig {
  siteUrl: string;
  supabaseUrl: string;
  anonKey: string;
  slowMs?: number;
  timeoutMs?: number;
}

export interface CheckResult {
  name: string;
  ok: boolean;
  status: number | null;
  ms: number;
  reason?: "timeout" | "network" | "status" | "slow" | "content";
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

interface Check {
  name: string;
  url: string;
  init?: RequestInit;
  expect?: (body: string) => boolean;
}

export function checksFor(config: UptimeConfig): Check[] {
  const site = config.siteUrl.endsWith("/") ? config.siteUrl : `${config.siteUrl}/`;
  const api = config.supabaseUrl.replace(/\/$/, "");
  const headers = { apikey: config.anonKey, Authorization: `Bearer ${config.anonKey}` };
  return [
    { name: "site", url: site, expect: (body) => body.includes('id="root"') },
    { name: "auth", url: `${api}/auth/v1/health`, init: { headers } },
    {
      name: "database",
      url: `${api}/rest/v1/rpc/public_reports`,
      init: { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ p_limit: 1 }) },
    },
  ];
}

export async function runChecks(config: UptimeConfig, fetchImpl: Fetch = fetch, now: () => number = Date.now): Promise<CheckResult[]> {
  const slowMs = config.slowMs ?? 5000;
  const timeoutMs = config.timeoutMs ?? 15000;
  return Promise.all(
    checksFor(config).map(async (check): Promise<CheckResult> => {
      const started = now();
      try {
        const response = await fetchImpl(check.url, { ...check.init, signal: AbortSignal.timeout(timeoutMs), redirect: "follow" });
        const body = check.expect ? await response.text() : "";
        const ms = now() - started;
        if (!response.ok) return { name: check.name, ok: false, status: response.status, ms, reason: "status" };
        if (check.expect && !check.expect(body)) return { name: check.name, ok: false, status: response.status, ms, reason: "content" };
        if (ms > slowMs) return { name: check.name, ok: false, status: response.status, ms, reason: "slow" };
        return { name: check.name, ok: true, status: response.status, ms };
      } catch (error) {
        const reason = error instanceof DOMException && error.name === "TimeoutError" ? "timeout" : "network";
        return { name: check.name, ok: false, status: null, ms: now() - started, reason };
      }
    }),
  );
}

export function alertText(results: CheckResult[], runUrl?: string): string {
  const failed = results.filter((result) => !result.ok);
  const lines = failed.map((result) => `• ${result.name}: ${result.reason}${result.status ? ` (HTTP ${result.status})` : ""} after ${result.ms} ms`);
  return [`Balagh uptime: ${failed.length} of ${results.length} checks failing`, ...lines, ...(runUrl ? [runUrl] : [])].join("\n");
}

const invokedDirectly = process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/uptime-check.ts");

if (invokedDirectly) {
  const env = process.env;
  const missing = ["SITE_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY"].filter((name) => !env[name]);
  if (missing.length > 0) {
    console.error(`uptime-check: missing ${missing.join(", ")}`);
    process.exit(2);
  }
  const results = await runChecks({ siteUrl: env.SITE_URL!, supabaseUrl: env.SUPABASE_URL!, anonKey: env.SUPABASE_ANON_KEY! });
  for (const result of results) console.log(`${result.ok ? "ok  " : "FAIL"} ${result.name} ${result.status ?? "-"} ${result.ms} ms${result.reason ? ` ${result.reason}` : ""}`);
  if (results.every((result) => result.ok)) process.exit(0);
  const text = alertText(results, env.RUN_URL);
  if (env.ONCALL_WEBHOOK_URL) {
    // Slack reads "text", Discord reads "content".
    await fetch(env.ONCALL_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, content: text }) }).catch(() => undefined);
  }
  process.exit(1);
}
