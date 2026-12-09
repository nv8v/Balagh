/**
 * Vercel Edge Function behind the decoy rewrites in vercel.json (/.env, /.git/*, /wp-admin, ...).
 * Strictly defensive: it slows the scanner down (3-8 s tarpit), answers with synthetic data
 * carrying a canary id, and reports the hit to the security-responder. It never contacts the
 * client's infrastructure and never reveals that the route is a trap.
 */
import { decoyResponse, isDecoyTrap, newCanary } from "./_decoys";

export const config = { runtime: "edge" };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const trapParam = url.searchParams.get("trap");
  const trap = isDecoyTrap(trapParam) ? trapParam : "env";
  const canary = newCanary();

  // Vercel sets x-real-ip itself; behind Cloudflare set DECOY_TRUSTED_IP_HEADER=cf-connecting-ip.
  const ipHeader = (process.env.DECOY_TRUSTED_IP_HEADER ?? "x-real-ip").toLowerCase();
  const ip = request.headers.get(ipHeader)?.split(",")[0]?.trim() ?? null;

  const report = reportHit({
    trap,
    canary,
    ip,
    method: request.method,
    path: url.searchParams.get("p") ?? null,
    userAgent: request.headers.get("user-agent"),
    country: request.headers.get("x-vercel-ip-country"),
    ja4: request.headers.get("cf-ja4") ?? null,
  });

  await Promise.allSettled([sleep(3000 + Math.random() * 5000), report]);

  const decoy = decoyResponse(trap, canary);
  return new Response(request.method === "HEAD" ? null : decoy.body, {
    status: decoy.status,
    headers: {
      "Content-Type": decoy.contentType,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

async function reportHit(hit: {
  trap: string;
  canary: string;
  ip: string | null;
  method: string;
  path: string | null;
  userAgent: string | null;
  country: string | null;
  ja4: string | null;
}) {
  const endpoint = process.env.SECURITY_RESPONDER_URL;
  const secret = process.env.SECURITY_WEBHOOK_SECRET;
  if (!endpoint || !secret) return;
  try {
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-balagh-webhook-secret": secret },
      body: JSON.stringify({
        type: "edge_event",
        event_type: "decoy_path_hit",
        severity: "medium",
        ip: hit.ip,
        ip_trusted: hit.ip !== null,
        user_agent: hit.userAgent?.slice(0, 512) ?? null,
        detail: { trap: hit.trap, canary: hit.canary, method: hit.method, path: hit.path?.slice(0, 256) ?? null, country: hit.country, ja4: hit.ja4 },
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Reporting is best effort; the response must look the same either way.
  }
}
