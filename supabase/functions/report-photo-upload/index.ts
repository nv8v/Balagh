// Supabase Edge Function (Deno). Stores a report photo after checking the caller, the report,
// the per-report quota and the file itself; metadata (EXIF/GPS, XMP, IPTC, comments) is stripped
// on the server whatever the client sent. Enabled in the app with VITE_SECURE_PHOTO_UPLOAD=true;
// afterwards set private.security_settings.direct_client_uploads = false.
//
// Deploy:  supabase functions deploy report-photo-upload
import { createClient } from "jsr:@supabase/supabase-js@2";
import { ImageRejected, sanitizeImage } from "../_shared/image-sanitize.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = new Set(
  (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((origin) => origin.trim()).filter(Boolean),
);

const BUCKET = "report-images";
const MAX_REQUEST_BYTES = 6 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin || !allowedOrigins.has(origin)) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const cors = corsHeaders(origin);
  // Generic error codes only: no stack traces, SQL errors or storage details reach the client.
  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

  if (request.method === "OPTIONS") return new Response(null, { status: origin && allowedOrigins.has(origin) ? 204 : 403, headers: cors });
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "forbidden" });

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "unauthorized" });
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_REQUEST_BYTES) return reply(413, { error: "too_large" });

  const user = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await user.auth.getUser();
  if (authError || !auth.user) return reply(401, { error: "unauthorized" });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(400, { error: "invalid_request" });
  }
  const reportId = String(form.get("report_id") ?? "");
  const position = Number(form.get("position") ?? "0");
  const file = form.get("file");
  if (!UUID.test(reportId) || !Number.isInteger(position) || position < 0 || position > 4 || !(file instanceof File)) {
    return reply(400, { error: "invalid_request" });
  }
  if (file.size > MAX_REQUEST_BYTES) return reply(413, { error: "too_large" });

  // Same rule as the storage policy: only the reporter, only while the report is submitted.
  const { data: allowed, error: permissionError } = await user.rpc("can_attach_report_image", { p_report_id: reportId });
  if (permissionError || allowed !== true) return reply(403, { error: "forbidden" });

  let image;
  try {
    image = sanitizeImage(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    return reply(422, { error: error instanceof ImageRejected ? error.code : "corrupt" });
  }

  const { data: existing, error: listError } = await admin.storage.from(BUCKET).list(`reports/${reportId}`, { limit: 10 });
  if (listError) return reply(500, { error: "upload_failed" });
  if ((existing ?? []).length >= 5) return reply(409, { error: "too_many_images" });

  const path = `reports/${reportId}/${crypto.randomUUID()}.${image.extension}`;
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, image.bytes, {
    contentType: image.mime,
    upsert: false,
    cacheControl: "3600",
  });
  if (uploadError) return reply(500, { error: "upload_failed" });

  // Inserted as the user, so the report_images RLS policy and 5-photo trigger still apply.
  const { error: rowError } = await user.from("report_images").insert({
    report_id: reportId,
    storage_path: path,
    mime_type: image.mime,
    size_bytes: image.bytes.length,
    width: image.width,
    height: image.height,
    position,
  });
  if (rowError) {
    await admin.storage.from(BUCKET).remove([path]);
    return reply(409, { error: "attach_failed" });
  }

  return reply(201, { path, width: image.width, height: image.height });
});
