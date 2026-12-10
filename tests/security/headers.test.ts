import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCsp, inlineScriptHashes, staticSecurityHeaders, supabaseOrigins } from "../../scripts/security-headers";

const root = process.cwd();
const indexHtml = readFileSync(join(root, "index.html"), "utf8");
const expected = staticSecurityHeaders(buildCsp({ scriptHashes: inlineScriptHashes(indexHtml) }));

function directive(csp: string, name: string) {
  return csp.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? "";
}

describe("security headers", () => {
  it("vercel.json sends exactly the generated headers (re-run after editing the inline script)", () => {
    const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const all = vercel.headers.find((rule) => rule.source === "/(.*)")!.headers;
    expect(all).toEqual(expected);
  });

  it("public/_headers (Cloudflare Pages, Netlify) matches as well", () => {
    const lines = readFileSync(join(root, "public/_headers"), "utf8").split("\n").slice(1).filter(Boolean);
    const parsed = lines.map((line) => {
      const index = line.indexOf(":");
      return { key: line.slice(0, index).trim(), value: line.slice(index + 1).trim() };
    });
    expect(parsed).toEqual(expected);
  });

  it("the CSP allows no inline script except the hashed theme script", () => {
    const csp = expected.find((header) => header.key === "Content-Security-Policy")!.value;
    const scripts = directive(csp, "script-src");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts.match(/'sha256-[A-Za-z0-9+/=]+'/g)).toHaveLength(1);
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "base-uri")).toBe("base-uri 'self'");
    expect(directive(csp, "form-action")).toBe("form-action 'self'");
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' https://*.supabase.co wss://*.supabase.co https://tiles.openfreemap.org https://challenges.cloudflare.com");
    expect(directive(csp, "img-src")).toBe("img-src 'self' data: blob: https://*.supabase.co https://tile.openstreetmap.org");
  });

  it("sends HSTS with preload and cross-origin isolation of the window", () => {
    const get = (key: string) => expected.find((header) => header.key === key)?.value;
    expect(get("Strict-Transport-Security")).toBe("max-age=63072000; includeSubDomains; preload");
    expect(get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(get("Cross-Origin-Resource-Policy")).toBe("same-origin");
  });

  it("pins the build-time meta CSP to the configured Supabase project", () => {
    const csp = buildCsp({ supabaseUrl: "https://abcdefghijklmnopqrst.supabase.co", scriptHashes: [], meta: true });
    expect(directive(csp, "connect-src")).toContain("https://abcdefghijklmnopqrst.supabase.co wss://abcdefghijklmnopqrst.supabase.co");
    expect(csp).not.toContain("*.supabase.co");
    expect(csp).not.toContain("frame-ancestors");
    expect(supabaseOrigins("http://evil.example").https).toBe("https://*.supabase.co");
    expect(supabaseOrigins("not a url").https).toBe("https://*.supabase.co");
  });

  it("ignores JSON-LD data blocks when hashing inline scripts", () => {
    expect(inlineScriptHashes('<script type="application/ld+json">{"a":1}</script><script>var a=1;</script><script src="/x.js"></script>')).toHaveLength(1);
  });
});
