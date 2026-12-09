import { describe, expect, it } from "vitest";
import { alertText, checksFor, runChecks } from "../../scripts/uptime-check";

const config = { siteUrl: "https://example.org/Balagh", supabaseUrl: "https://ref.supabase.co/", anonKey: "anon" };

function fakeFetch(responses: Record<string, { status: number; body?: string } | Error>) {
  return async (url: string) => {
    const response = responses[url];
    if (response instanceof Error) throw response;
    return new Response(response?.body ?? "{}", { status: response?.status ?? 404 });
  };
}

describe("uptime check", () => {
  it("probes the site, Auth health and a public read-only RPC", () => {
    expect(checksFor(config).map((check) => [check.name, check.url, check.init?.method ?? "GET"])).toEqual([
      ["site", "https://example.org/Balagh/", "GET"],
      ["auth", "https://ref.supabase.co/auth/v1/health", "GET"],
      ["database", "https://ref.supabase.co/rest/v1/rpc/public_reports", "POST"],
    ]);
  });

  it("reports failures by kind without response bodies", async () => {
    const results = await runChecks(
      config,
      fakeFetch({
        "https://example.org/Balagh/": { status: 200, body: "<h1>Maintenance</h1>" },
        "https://ref.supabase.co/auth/v1/health": { status: 200 },
        "https://ref.supabase.co/rest/v1/rpc/public_reports": new TypeError("fetch failed"),
      }),
      () => 0,
    );
    expect(results).toEqual([
      { name: "site", ok: false, status: 200, ms: 0, reason: "content" },
      { name: "auth", ok: true, status: 200, ms: 0 },
      { name: "database", ok: false, status: null, ms: 0, reason: "network" },
    ]);
    const text = alertText(results, "https://github.com/run/1");
    expect(text).toBe(
      "Balagh uptime: 2 of 3 checks failing\n• site: content (HTTP 200) after 0 ms\n• database: network after 0 ms\nhttps://github.com/run/1",
    );
  });

  it("flags slow answers", async () => {
    let clock = 0;
    const results = await runChecks(
      { ...config, slowMs: 100 },
      async () => {
        clock += 500;
        return new Response('<div id="root"></div>', { status: 200 });
      },
      () => clock,
    );
    expect(results.every((result) => result.reason === "slow")).toBe(true);
  });
});
