import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

type ReportRecord = {
  id: string;
  reference: string | null;
  city_id: string;
  arrondissement_id: string;
  neighborhood_id: string | null;
  category_id: string;
  department_id: string | null;
  description: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  status: string | null;
  created_at: string | null;
};

type DatabaseWebhookPayload = {
  type: string;
  table: string;
  schema: string;
  record: ReportRecord;
};

type ImageRecord = {
  storage_path: string;
  mime_type: string;
  position: number;
};

const BUCKET = "report-images";
const MAX_CAPTION_LENGTH = 1024;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const truncate = (value: unknown, max: number) => {
  const text = String(value ?? "").trim();
  if (text.length <= max) return text;
  return text.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
};

const label = (labels: unknown, fallback: string) => {
  if (!labels || typeof labels !== "object") return fallback;
  const values = labels as Record<string, unknown>;
  const value = values.fr ?? values.ary ?? values.en ?? values.ar;
  return typeof value === "string" && value.trim() ? value : fallback;
};

const statusLabel = (status: string | null) => {
  const labels: Record<string, string> = {
    submitted: "Soumis",
    under_review: "En cours d’examen",
    accepted: "Accepté",
    in_progress: "En traitement",
    resolved: "Résolu",
    rejected: "Rejeté",
  };
  return labels[status ?? ""] ?? status ?? "Non précisé";
};

const formatDate = (value: string | null) => {
  if (!value) return "Non précisée";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Non précisée";
  return new Intl.DateTimeFormat("fr-MA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  }).format(date);
};

function buildCaption(
  report: ReportRecord,
  category: string,
  department: string,
  city: string,
  arrondissement: string,
  neighborhood: string,
) {
  const mapUrl =
    typeof report.lat === "number" && typeof report.lng === "number"
      ? `https://www.google.com/maps?q=${report.lat},${report.lng}`
      : null;

  const lines = [
    "🚨 | Nouveau signalement — Balagh",
    "",
    `Référence : ${escapeHtml(report.reference || report.id)}`,
    `Catégorie : ${escapeHtml(category)}`,
    "",
    "Description :",
    escapeHtml(truncate(report.description || "Aucune description", 360)),
    "",
    "📍 | Localisation :",
    escapeHtml(report.address ? truncate(report.address, 150) : "Non précisée"),
    `${escapeHtml(neighborhood)}, ${escapeHtml(arrondissement)}, ${escapeHtml(city)}`,
    "",
    `🏢 | Service responsable : ${escapeHtml(department)}`,
    `📊 | Statut : ${escapeHtml(statusLabel(report.status))}`,
    `🕒 | Date : ${escapeHtml(formatDate(report.created_at))}`,
    "",
    mapUrl
      ? `🗺️ | Google Maps : <a href="${mapUrl}">Ouvrir la carte</a>`
      : "🗺️ | Google Maps : Indisponible",
    "",
    "— Balagh | Signalement citoyen 📯.",
  ];

  let caption = lines.join("\n");
  if (caption.length > MAX_CAPTION_LENGTH) {
    caption = caption.slice(0, MAX_CAPTION_LENGTH - 1);
  }
  return { caption, mapUrl };
}

async function telegramRequest(
  token: string,
  method: string,
  body: Record<string, unknown>,
) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const result = await response.json();
  if (!response.ok || !result.ok) {
    console.error("Telegram API error", {
      method,
      status: response.status,
      description: result?.description ?? "Unknown Telegram API error",
    });
    throw new Error(`Telegram ${method} failed`);
  }
  return result;
}

async function waitForUploadedImages(
  supabase: ReturnType<typeof createClient>,
  reportId: string,
): Promise<ImageRecord[]> {
  let previousSignature = "";
  let stablePolls = 0;
  const startedAt = Date.now();
  let images: ImageRecord[] = [];

  // The client inserts the report first, then uploads photos one by one.
  // Wait for the image metadata rows to settle before notifying Telegram.
  for (let attempt = 0; attempt < 18; attempt += 1) {
    const { data, error } = await supabase
      .from("report_images")
      .select("storage_path, mime_type, position")
      .eq("report_id", reportId)
      .order("position", { ascending: true });

    if (error) throw new Error(`Could not read report images: ${error.message}`);

    images = (data ?? []) as ImageRecord[];
    const signature = images.map((item) => item.storage_path).join("|");

    if (signature === previousSignature) {
      stablePolls += 1;
    } else {
      previousSignature = signature;
      stablePolls = 0;
    }

    const elapsed = Date.now() - startedAt;
    if (elapsed >= 12_000 && images.length === 0) break;
    if (elapsed >= 6_000 && images.length > 0 && stablePolls >= 3) break;

    await sleep(1_500);
  }

  return images;
}

async function sendReportNotification(
  supabase: ReturnType<typeof createClient>,
  token: string,
  chatId: string,
  reportId: string,
) {
  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id, reference, city_id, arrondissement_id, neighborhood_id, category_id, department_id, description, address, lat, lng, status, created_at")
    .eq("id", reportId)
    .maybeSingle();

  if (reportError) throw new Error(`Could not read report: ${reportError.message}`);
  if (!report) throw new Error("Report not found after webhook");

  const [categoryResult, cityResult, arrondissementResult, neighborhoodResult] =
    await Promise.all([
      supabase.from("categories").select("labels, default_department_id").eq("id", report.category_id).maybeSingle(),
      supabase.from("cities").select("labels").eq("id", report.city_id).maybeSingle(),
      supabase.from("arrondissements").select("labels").eq("id", report.arrondissement_id).maybeSingle(),
      report.neighborhood_id
        ? supabase.from("neighborhoods").select("labels").eq("id", report.neighborhood_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

  for (const result of [categoryResult, cityResult, arrondissementResult, neighborhoodResult]) {
    if (result.error) throw new Error(`Could not read report labels: ${result.error.message}`);
  }

  const departmentId = report.department_id ?? categoryResult.data?.default_department_id ?? null;
  const departmentResult = departmentId
    ? await supabase.from("departments").select("labels").eq("id", departmentId).maybeSingle()
    : { data: null, error: null };

  if (departmentResult.error) {
    throw new Error(`Could not read department: ${departmentResult.error.message}`);
  }

  const category = label(categoryResult.data?.labels, report.category_id || "Non précisée");
  const department = label(departmentResult.data?.labels, "Non affecté");
  const city = label(cityResult.data?.labels, "Non précisé");
  const arrondissement = label(arrondissementResult.data?.labels, "Non précisé");
  const neighborhood = label(neighborhoodResult.data?.labels, "Non précisé");

  const { caption } = buildCaption(
    report as ReportRecord,
    category,
    department,
    city,
    arrondissement,
    neighborhood,
  );

  const images = await waitForUploadedImages(supabase, reportId);

  if (images.length === 0) {
    await telegramRequest(token, "sendMessage", {
      chat_id: chatId,
      text: caption,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    });
    console.log("Telegram report notification sent without photos", { reportId });
    return;
  }

  const paths = images.map((image) => image.storage_path);
  const { data: signedFiles, error: signedError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, 600);

  if (signedError) {
    throw new Error(`Could not sign report photos: ${signedError.message}`);
  }

  const signedUrlByPath = new Map(
    (signedFiles ?? [])
      .filter((item) => item.path && item.signedUrl)
      .map((item) => [item.path!, item.signedUrl!]),
  );

  const photoUrls = images.map((image) => signedUrlByPath.get(image.storage_path));
  if (photoUrls.some((url) => !url)) {
    throw new Error("One or more report photos could not be signed");
  }

  if (photoUrls.length === 1) {
    await telegramRequest(token, "sendPhoto", {
      chat_id: chatId,
      photo: photoUrls[0],
      caption,
      parse_mode: "HTML",
      show_caption_above_media: true,
    });
  } else {
    const media = photoUrls.map((url, index) => ({
      type: "photo",
      media: url,
      ...(index === 0 ? { caption, parse_mode: "HTML" } : {}),
    }));

    await telegramRequest(token, "sendMediaGroup", {
      chat_id: chatId,
      media,
    });
  }

  console.log("Telegram report notification sent with photos", {
    reportId,
    photoCount: photoUrls.length,
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");

  let secretKey: string | undefined;
  try {
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    secretKey = secretKeys.default;
  } catch {
    console.error("SUPABASE_SECRET_KEYS is not valid JSON");
  }
  secretKey ??= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!token || !chatId) {
    console.error("Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID");
    return Response.json({ error: "Telegram is not configured" }, { status: 500 });
  }

  if (!supabaseUrl || !secretKey) {
    console.error("Missing Supabase server-side credentials");
    return Response.json({ error: "Supabase server credentials are not configured" }, { status: 500 });
  }

  let payload: DatabaseWebhookPayload;
  try {
    payload = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (
    payload.type !== "INSERT" ||
    payload.schema !== "public" ||
    payload.table !== "reports" ||
    !payload.record?.id
  ) {
    return Response.json({ ignored: true }, { status: 200 });
  }

  const supabaseAdmin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Acknowledge the database webhook immediately. The client uploads images
  // after inserting the report, so notification work runs in the background.
  EdgeRuntime.waitUntil(
    sendReportNotification(supabaseAdmin, token, chatId, payload.record.id)
      .catch((error) => {
        console.error("Balagh Telegram notification failed", {
          reportId: payload.record.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }),
  );

  return Response.json({ accepted: true, report_id: payload.record.id }, { status: 202 });
});
