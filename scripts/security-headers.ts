/**
 * Single source of truth for the Content-Security-Policy and the other security headers.
 * Used by vite.config.ts (meta CSP injected at build time, needed on GitHub Pages where headers
 * cannot be set) and by tests/security/headers.test.ts, which checks that vercel.json and
 * public/_headers carry exactly the same policy.
 */
import { createHash } from "node:crypto";

export const SUPABASE_WILDCARD = "https://*.supabase.co";
export const OSM_TILES = "https://tile.openstreetmap.org";
/** Vector tiles and label fonts for the map (OpenFreeMap, no API key). */
export const MAP_TILES = "https://tiles.openfreemap.org";
export const TURNSTILE = "https://challenges.cloudflare.com";

/** SHA-256 hashes of the executable inline scripts in an HTML document (JSON data blocks excluded). */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = [];
  for (const match of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
    const attributes = match[1] ?? "";
    if (/\ssrc\s*=/i.test(attributes)) continue;
    const type = attributes.match(/\stype\s*=\s*["']?([^"'\s>]+)/i)?.[1]?.toLowerCase();
    if (type && type !== "module" && type !== "text/javascript" && type !== "application/javascript") continue;
    hashes.push(`'sha256-${createHash("sha256").update(match[2] ?? "", "utf8").digest("base64")}'`);
  }
  return hashes;
}

export function supabaseOrigins(url: string | undefined): { https: string; wss: string } {
  try {
    if (!url) throw new Error("missing");
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") throw new Error("insecure");
    return { https: parsed.origin, wss: parsed.origin.replace(/^http/, "ws") };
  } catch {
    return { https: SUPABASE_WILDCARD, wss: SUPABASE_WILDCARD.replace(/^https/, "wss") };
  }
}

/** Origin that receives error reports, or nothing when the DSN is missing or not https. */
export function sentryOrigin(dsn: string | undefined): string[] {
  try {
    const parsed = new URL(dsn ?? "");
    return parsed.protocol === "https:" && parsed.username ? [parsed.origin] : [];
  } catch {
    return [];
  }
}

export function buildCsp(options: { supabaseUrl?: string; sentryDsn?: string; scriptHashes: string[]; meta?: boolean }): string {
  const supabase = supabaseOrigins(options.supabaseUrl);
  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", ...options.scriptHashes, TURNSTILE]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:", supabase.https, OSM_TILES]],
    ["font-src", ["'self'"]],
    ["connect-src", ["'self'", supabase.https, supabase.wss, MAP_TILES, TURNSTILE, ...sentryOrigin(options.sentryDsn)]],
    ["frame-src", [TURNSTILE]],
    ["worker-src", ["'self'", "blob:"]],
    ["media-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
  ];
  const policy = directives.map(([name, values]) => `${name} ${values.join(" ")}`);
  // frame-ancestors is ignored in a <meta> policy, and upgrade-insecure-requests there would break
  // `vite preview` over http://localhost; both are sent as real headers where the host allows it.
  if (!options.meta) policy.push("frame-ancestors 'none'", "upgrade-insecure-requests");
  return policy.join("; ");
}

/** Headers that must be sent with every response (Vercel, Cloudflare Pages / Netlify _headers). */
export function staticSecurityHeaders(csp: string): Array<{ key: string; value: string }> {
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=(), usb=()" },
  ];
}
