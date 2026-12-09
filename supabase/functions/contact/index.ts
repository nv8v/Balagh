// Supabase Edge Function (Deno). Public contact form: validates the message, applies the rate limit
// (public.contact_rate_limit_hit, salted IP hash only), optionally checks Cloudflare Turnstile, then
// emails the team inbox. The message is never stored and never logged.
//
// Deploy:  supabase functions deploy contact --no-verify-jwt
// Secrets: CONTACT_TO_EMAIL, EMAIL_FROM, RESEND_API_KEY, CONTACT_HASH_SALT, ALLOWED_ORIGINS,
//          TURNSTILE_SECRET_KEY (optional; required when the site uses Turnstile)
import { createClient } from "jsr:@supabase/supabase-js@2";
import { clientIp, contactEmail, hashIp, looksAutomated, validateContact } from "../_shared/contact.ts";
import { sendEmail } from "../_shared/email.ts";
import { allowedOriginsFromEnv, corsHeaders, jsonReply } from "../_shared/http.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = allowedOriginsFromEnv(Deno.env.get("ALLOWED_ORIGINS"));
const MAX_REQUEST_BYTES = 16 * 1024;

async function turnstilePasses(token: unknown, ip: string | null): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return true;
  if (typeof token !== "string" || token.length > 2048) return false;
  const form = new FormData();
  form.set("secret", secret);
  form.set("response", token);
  if (ip) form.set("remoteip", ip);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false;
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const cors = corsHeaders(origin, allowedOrigins);
  const reply = jsonReply(cors);

  if (request.method === "OPTIONS") return new Response(null, { status: origin && allowedOrigins.has(origin) ? 204 : 403, headers: cors });
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
  if (!origin || !allowedOrigins.has(origin)) return reply(403, { error: "forbidden" });
  if (Number(request.headers.get("content-length") ?? "0") > MAX_REQUEST_BYTES) return reply(413, { error: "too_large" });

  const to = Deno.env.get("CONTACT_TO_EMAIL");
  const salt = Deno.env.get("CONTACT_HASH_SALT");
  if (!to || !salt) return reply(503, { error: "not_configured" });

  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return reply(400, { error: "invalid_request" });
  }
  const reference = crypto.randomUUID().slice(0, 8).toUpperCase();
  // Same answer as a real send, so automated senders learn nothing.
  if (looksAutomated(body)) return reply(202, { sent: true, reference });
  const parsed = validateContact(body);
  if (!parsed.ok) return reply(400, { error: parsed.error });

  const ip = clientIp(request.headers);
  const { data: allowed, error: limitError } = await admin.rpc("contact_rate_limit_hit", { p_ip_hash: await hashIp(ip ?? "unknown", salt) });
  if (limitError) {
    console.error("contact: rate limit check failed", limitError.code);
    return reply(500, { error: "send_failed" });
  }
  if (allowed !== true) return reply(429, { error: "rate_limited" });
  if (!(await turnstilePasses((body as { captcha_token?: unknown }).captcha_token, ip))) return reply(400, { error: "captcha_failed" });

  const { subject, text } = contactEmail(parsed.value, reference);
  const result = await sendEmail(
    { to, subject, text, replyTo: parsed.value.email },
    { apiKey: Deno.env.get("RESEND_API_KEY"), from: Deno.env.get("EMAIL_FROM") },
  );
  if (!result.ok) {
    console.error("contact: email not sent", result.reason, result.status ?? "");
    return reply(result.reason === "not_configured" ? 503 : 502, { error: result.reason === "not_configured" ? "not_configured" : "send_failed" });
  }
  return reply(202, { sent: true, reference });
});
