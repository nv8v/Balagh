// Supabase Edge Function (Deno). Deletes the caller's citizen account (law 09-08 right to erasure).
// Reports are kept for the public record but unlinked from the person first, by
// public.account_deletion_detach(); then the auth user is deleted, which removes the profile.
// Requires a sign-in within the last 15 minutes. Staff accounts are refused (an admin must demote first).
//
// Deploy:  supabase functions deploy delete-account
// Secrets: ALLOWED_ORIGINS (comma-separated site origins)
import { createClient } from "jsr:@supabase/supabase-js@2";
import { allowedOriginsFromEnv, corsHeaders, jsonReply } from "../_shared/http.ts";
import { decodeJwtPayload, signedInRecently } from "../_shared/recent-auth.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = allowedOriginsFromEnv(Deno.env.get("ALLOWED_ORIGINS"));
const RECENT_SIGN_IN_SECONDS = 15 * 60;

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const cors = corsHeaders(origin, allowedOrigins);
  const reply = jsonReply(cors);

  if (request.method === "OPTIONS") return new Response(null, { status: origin && allowedOrigins.has(origin) ? 204 : 403, headers: cors });
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "forbidden" });

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "unauthorized" });
  const user = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await user.auth.getUser();
  if (authError || !auth.user) return reply(401, { error: "unauthorized" });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "invalid_request" });
  }
  if (!body || typeof body !== "object" || (body as { confirm?: unknown }).confirm !== "delete-my-account") {
    return reply(400, { error: "confirmation_required" });
  }

  const payload = decodeJwtPayload(authorization.slice("Bearer ".length));
  if (!signedInRecently(payload, Math.floor(Date.now() / 1000), RECENT_SIGN_IN_SECONDS)) {
    return reply(401, { error: "reauthentication_required" });
  }

  const { error: detachError } = await admin.rpc("account_deletion_detach", { p_user: auth.user.id });
  if (detachError) {
    if (detachError.message.includes("staff_account")) return reply(409, { error: "staff_account" });
    console.error("delete-account: detach failed", detachError.code);
    return reply(500, { error: "deletion_failed" });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(auth.user.id);
  if (deleteError) {
    // The reports are already unlinked; retrying finishes the deletion.
    console.error("delete-account: auth deletion failed", deleteError.status);
    return reply(500, { error: "deletion_failed" });
  }

  return reply(200, { deleted: true });
});
