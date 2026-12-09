// Supabase Edge Function (Deno). Turns status emails off from a signed link, without signing in.
//   - The /unsubscribe page posts {"token": "..."} (allowlisted origins only).
//   - Mail clients use RFC 8058 one-click: POST ?token=... with body "List-Unsubscribe=One-Click".
// GET never changes anything, so link scanners cannot unsubscribe people. The answer is the same
// whether or not the account still exists.
//
// Deploy:  supabase functions deploy unsubscribe --no-verify-jwt
// Secrets: UNSUBSCRIBE_SECRET (same value as notify-status), ALLOWED_ORIGINS
import { createClient } from "jsr:@supabase/supabase-js@2";
import { allowedOriginsFromEnv, corsHeaders, jsonReply } from "../_shared/http.ts";
import { unsubscribeSecretUsable, verifyUnsubscribeToken } from "../_shared/unsubscribe.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = allowedOriginsFromEnv(Deno.env.get("ALLOWED_ORIGINS"));
const MAX_BODY_BYTES = 2048;

async function readToken(request: Request, origin: string | null): Promise<unknown> {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return null;
  const type = request.headers.get("content-type") ?? "";
  if (type.startsWith("application/x-www-form-urlencoded") || type.startsWith("multipart/form-data")) {
    const oneClick = new URLSearchParams(raw).get("List-Unsubscribe") === "One-Click";
    return oneClick ? new URL(request.url).searchParams.get("token") : null;
  }
  if (!origin || !allowedOrigins.has(origin)) return null;
  try {
    return (JSON.parse(raw) as { token?: unknown }).token;
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const cors = corsHeaders(origin, allowedOrigins);
  const reply = jsonReply(cors);

  if (request.method === "OPTIONS") return new Response(null, { status: origin && allowedOrigins.has(origin) ? 204 : 403, headers: cors });
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const secret = Deno.env.get("UNSUBSCRIBE_SECRET");
  if (!unsubscribeSecretUsable(secret)) return reply(503, { error: "not_configured" });

  const userId = await verifyUnsubscribeToken(await readToken(request, origin), secret);
  if (!userId) return reply(400, { error: "invalid_link" });

  const { error } = await admin.rpc("unsubscribe_status_emails", { p_user: userId });
  if (error) {
    console.error("unsubscribe: update failed", error.code);
    return reply(500, { error: "unsubscribe_failed" });
  }
  return reply(200, { unsubscribed: true });
});
