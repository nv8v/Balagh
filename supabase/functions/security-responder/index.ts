// Supabase Edge Function (Deno). Receives security events from the database (pg_net trigger on
// private.security_audit_logs) and from the decoy routes, and responds defensively:
// alert, ban the account, revoke its sessions, challenge/block the IP at Cloudflare for a limited time.
// Also runs the scheduled sweep (expired Cloudflare rules, orphaned photo uploads).
//
// Deploy:  supabase functions deploy security-responder --no-verify-jwt
// Secrets: see docs/security/README.md ("Edge Function secrets").
import { createClient } from "jsr:@supabase/supabase-js@2";
import { decide, policyFromEnv, type Decision, type SecurityEvent, type Severity } from "../_shared/responder-policy.ts";
import { secretsMatch } from "../_shared/secrets.ts";

const env = (name: string) => Deno.env.get(name) ?? undefined;
const admin = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const policy = policyFromEnv(env);
const SEVERITIES = new Set<Severity>(["info", "low", "medium", "high", "critical"]);
const MAX_BODY_BYTES = 32 * 1024;

const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

Deno.serve(async (request) => {
  if (request.method !== "POST") return empty(405);
  if (!(await secretsMatch(request.headers.get("x-balagh-webhook-secret"), env("SECURITY_WEBHOOK_SECRET")))) return empty(401);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return empty(413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return empty(400);
  }

  try {
    if (body.type === "security_event") await handleDatabaseEvent(body.event as Record<string, unknown>);
    else if (body.type === "edge_event") await handleEdgeEvent(body);
    else if (body.type === "sweep") await sweep();
    else return empty(400);
  } catch (error) {
    console.error("security-responder failed", error instanceof Error ? error.message : "unknown");
    return empty(500);
  }
  return empty(202);
});

/* ----------------------------------------------------------------- inputs */

async function handleDatabaseEvent(row: Record<string, unknown> | undefined) {
  if (!row || typeof row.event_type !== "string" || !SEVERITIES.has(row.severity as Severity)) return;
  const metadata = (row.metadata ?? {}) as Record<string, unknown>;
  const scores = (metadata.scores ?? {}) as Record<string, number>;
  const event: SecurityEvent = {
    event_type: row.event_type,
    severity: row.severity as Severity,
    actor_id: typeof row.actor_id === "string" ? row.actor_id : null,
    ip: typeof row.ip === "string" ? row.ip : null,
    ip_trusted: metadata.ip_trusted === true,
    actor_score: scores.actor ?? null,
    ip_score: scores.ip ?? null,
  };
  await respond(event, { audit_id: row.id, detail: metadata.detail ?? null });
}

async function handleEdgeEvent(body: Record<string, unknown>) {
  const severity = SEVERITIES.has(body.severity as Severity) ? (body.severity as Severity) : "medium";
  const eventType = typeof body.event_type === "string" && /^[a-z][a-z0-9_]{2,63}$/.test(body.event_type) ? body.event_type : "edge_event";
  const ip = typeof body.ip === "string" ? body.ip.slice(0, 64) : null;
  const ipTrusted = body.ip_trusted === true;
  const { data, error } = await admin.rpc("security_ingest_event", {
    p_event_type: eventType,
    p_severity: severity,
    p_actor: null,
    p_ip: ip,
    p_ip_trusted: ipTrusted,
    p_user_agent: typeof body.user_agent === "string" ? body.user_agent.slice(0, 512) : null,
    p_detail: (body.detail ?? {}) as Record<string, unknown>,
  });
  if (error) throw new Error(`ingest failed: ${error.code}`);
  const scores = ((data as { scores?: Record<string, number> } | null)?.scores ?? {}) as Record<string, number>;
  await respond(
    { event_type: eventType, severity, actor_id: null, ip, ip_trusted: ipTrusted, ip_score: scores.ip ?? null },
    { detail: body.detail ?? null },
  );
}

/* ----------------------------------------------------------------- actions */

async function respond(event: SecurityEvent, context: Record<string, unknown>) {
  const decision = decide(event, policy);
  const outcomes: string[] = [];

  if (decision.enforced) {
    if (decision.banUser) {
      const { error } = await admin.auth.admin.updateUserById(decision.banUser.userId, { ban_duration: `${decision.banUser.hours}h` });
      outcomes.push(error ? "ban:failed" : "ban:ok");
    }
    if (decision.revokeSessions && decision.banUser) {
      const { error } = await admin.rpc("security_revoke_sessions", { p_user_id: decision.banUser.userId });
      outcomes.push(error ? "revoke:failed" : "revoke:ok");
    }
    if (decision.ipAction) outcomes.push(await cloudflareRestrict(decision.ipAction, event.event_type));
  }

  if (decision.alert) await sendAlerts(event, decision, outcomes, context);

  if (decision.banUser || decision.ipAction || decision.alert) {
    await admin.rpc("security_ingest_event", {
      p_event_type: "responder_action",
      p_severity: "info",
      p_actor: decision.banUser?.userId ?? null,
      p_ip: decision.ipAction?.ip ?? null,
      p_ip_trusted: false,
      p_user_agent: null,
      p_detail: { trigger: event.event_type, mode: policy.mode, reasons: decision.reasons, outcomes },
    });
  }
}

const CF_NOTE = "balagh-auto";

async function cloudflareRestrict(action: NonNullable<Decision["ipAction"]>, reason: string): Promise<string> {
  const token = env("CLOUDFLARE_API_TOKEN");
  const zone = env("CLOUDFLARE_ZONE_ID");
  if (!token || !zone) return "cloudflare:not_configured";
  const until = new Date(Date.now() + action.hours * 3600_000).toISOString();
  const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/firewall/access_rules/rules`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: action.mode,
      configuration: { target: action.ip.includes(":") ? "ip6" : "ip", value: action.ip },
      notes: `${CF_NOTE} until=${until} reason=${reason}`,
    }),
    signal: AbortSignal.timeout(5000),
  });
  // 409/400 "duplicate" means the IP is already restricted.
  return response.ok ? `cloudflare:${action.mode}` : `cloudflare:http_${response.status}`;
}

async function sweep() {
  const token = env("CLOUDFLARE_API_TOKEN");
  const zone = env("CLOUDFLARE_ZONE_ID");
  if (token && zone) {
    const base = `https://api.cloudflare.com/client/v4/zones/${zone}/firewall/access_rules/rules`;
    const headers = { Authorization: `Bearer ${token}` };
    const list = await fetch(`${base}?notes=${encodeURIComponent(CF_NOTE)}&per_page=100`, { headers, signal: AbortSignal.timeout(5000) });
    if (list.ok) {
      const { result = [] } = (await list.json()) as { result?: Array<{ id: string; notes?: string }> };
      const now = Date.now();
      for (const rule of result) {
        const until = rule.notes?.match(/until=(\S+)/)?.[1];
        if (rule.notes?.startsWith(CF_NOTE) && until && Date.parse(until) < now) {
          await fetch(`${base}/${rule.id}`, { method: "DELETE", headers, signal: AbortSignal.timeout(5000) });
        }
      }
    }
  }

  // Photos uploaded but never attached to a report (abandoned submissions).
  const { data: orphans } = await admin.rpc("list_orphan_report_objects", { p_older_than: "6 hours", p_limit: 500 });
  const names = ((orphans ?? []) as Array<{ name: string }>).map((row) => row.name);
  for (let i = 0; i < names.length; i += 100) {
    await admin.storage.from("report-images").remove(names.slice(i, i + 100));
  }
}

/* ----------------------------------------------------------------- alerts */

async function sendAlerts(event: SecurityEvent, decision: Decision, outcomes: string[], context: Record<string, unknown>) {
  const summary = [
    `[Balagh security] ${event.severity.toUpperCase()} ${event.event_type}`,
    event.actor_id ? `user=${event.actor_id}` : null,
    event.ip ? `ip=${event.ip}${event.ip_trusted ? "" : " (untrusted)"}` : null,
    `mode=${policy.mode}`,
    decision.reasons.length ? `reasons=${decision.reasons.join(",")}` : null,
    outcomes.length ? `actions=${outcomes.join(",")}` : null,
  ]
    .filter(Boolean)
    .join(" | ");
  const payload = { ...event, decision: { ...decision }, outcomes, context, at: new Date().toISOString() };
  const jobs: Promise<unknown>[] = [];

  const chat = env("SECURITY_ALERT_WEBHOOK_URL");
  // Slack reads "text", Discord reads "content".
  if (chat) jobs.push(post(chat, { text: summary, content: summary.slice(0, 1900) }));

  const siem = env("SECURITY_SIEM_URL");
  if (siem) jobs.push(post(siem, payload, env("SECURITY_SIEM_TOKEN")));

  const resendKey = env("RESEND_API_KEY");
  const mailTo = env("SECURITY_ALERT_EMAIL_TO");
  const mailFrom = env("SECURITY_ALERT_EMAIL_FROM");
  if (resendKey && mailTo && mailFrom) {
    jobs.push(
      post(
        "https://api.resend.com/emails",
        { from: mailFrom, to: mailTo.split(",").map((item) => item.trim()), subject: summary.slice(0, 150), text: JSON.stringify(payload, null, 2) },
        resendKey,
      ),
    );
  }
  await Promise.allSettled(jobs);
}

function post(url: string, body: unknown, bearer?: string) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
}
