// Supabase Edge Function (Deno). Sends one status-change email. Called by the database through pg_net
// (private.dispatch_status_email) with the outbox id only and a shared secret, never by browsers.
// The email is built from public.claim_status_email(), which leaves out coordinates, the address,
// the description and internal notes. Logs carry codes only: no address, reference or content.
//
// Deploy:  supabase functions deploy notify-status --no-verify-jwt
// Secrets: NOTIFY_WEBHOOK_SECRET (same value as the Vault secret `notification_webhook_secret`),
//          UNSUBSCRIBE_SECRET (at least 32 characters), PUBLIC_SITE_URL, RESEND_API_KEY, EMAIL_FROM
import { createClient } from "jsr:@supabase/supabase-js@2";
import { sendEmail } from "../_shared/email.ts";
import { secretsMatch } from "../_shared/secrets.ts";
import { renderStatusEmail, type StatusEmailClaim } from "../_shared/status-email.ts";
import { signUnsubscribeToken, unsubscribeSecretUsable } from "../_shared/unsubscribe.ts";

const env = (name: string) => Deno.env.get(name) ?? undefined;
const supabaseUrl = env("SUPABASE_URL")!;
const admin = createClient(supabaseUrl, env("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const MAX_BODY_BYTES = 1024;

const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

async function complete(outboxId: number, state: "sent" | "failed" | "skipped", code?: string) {
  const { error } = await admin.rpc("complete_status_email", { p_outbox_id: outboxId, p_state: state, p_error: code ?? null });
  if (error) console.error("notify-status: completion not recorded", error.code);
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return empty(405);
  if (!(await secretsMatch(request.headers.get("x-balagh-webhook-secret"), env("NOTIFY_WEBHOOK_SECRET")))) return empty(401);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return empty(413);
  let outboxId: number;
  try {
    outboxId = Number((JSON.parse(raw) as { outbox_id?: unknown }).outbox_id);
  } catch {
    return empty(400);
  }
  if (!Number.isSafeInteger(outboxId) || outboxId <= 0) return empty(400);

  const siteUrl = env("PUBLIC_SITE_URL");
  const unsubscribeSecret = env("UNSUBSCRIBE_SECRET");
  if (!siteUrl || !unsubscribeSecretUsable(unsubscribeSecret)) {
    console.error("notify-status: not configured");
    return empty(503);
  }

  const { data, error } = await admin.rpc("claim_status_email", { p_outbox_id: outboxId });
  if (error) {
    console.error("notify-status: claim failed", error.code);
    return empty(500);
  }
  // Already sent, being sent, opted out or unknown: nothing to do.
  if (!data) return empty(204);
  const claim = data as StatusEmailClaim;

  const { data: user, error: userError } = await admin.auth.admin.getUserById(claim.recipient_id);
  const to = user?.user?.email;
  if (userError || !to) {
    await complete(outboxId, userError ? "failed" : "skipped", userError ? "user_lookup_failed" : "no_email");
    return empty(userError ? 502 : 204);
  }

  let email;
  try {
    email = renderStatusEmail(claim, {
      siteUrl,
      functionsUrl: `${supabaseUrl}/functions/v1`,
      unsubscribeToken: await signUnsubscribeToken(claim.recipient_id, unsubscribeSecret),
    });
  } catch {
    await complete(outboxId, "skipped", "render_failed");
    return empty(204);
  }

  const result = await sendEmail({ to, ...email }, { apiKey: env("RESEND_API_KEY"), from: env("EMAIL_FROM") });
  if (!result.ok) {
    console.error("notify-status: email not sent", result.reason, result.status ?? "");
    await complete(outboxId, "failed", result.reason === "not_configured" ? "not_configured" : `provider_${result.reason}`);
    return empty(result.reason === "not_configured" ? 503 : 502);
  }
  await complete(outboxId, "sent");
  return empty(202);
});
