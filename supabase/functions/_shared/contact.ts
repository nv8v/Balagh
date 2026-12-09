/** Contact-form rules shared by the Edge Function and its tests; src/domain/contact.ts mirrors them for the browser. */
export const contactTopics = ["question", "privacy", "accessibility", "partnership", "other"] as const;
export type ContactTopic = (typeof contactTopics)[number];

export const contactLimits = { nameMax: 80, emailMax: 254, messageMin: 20, messageMax: 2000, minFillMs: 3000 } as const;

const locales = ["fr", "ar", "ary", "zgh", "en", "es", "de"] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactMessage {
  name: string | null;
  email: string;
  topic: ContactTopic;
  message: string;
  locale: (typeof locales)[number];
}

export type ContactValidation = { ok: true; value: ContactMessage } | { ok: false; error: "invalid_request" };

export function validateContact(input: unknown): ContactValidation {
  if (!input || typeof input !== "object") return { ok: false, error: "invalid_request" };
  const body = input as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const topic = body.topic;
  const locale = body.locale;
  if (name.length > contactLimits.nameMax) return { ok: false, error: "invalid_request" };
  if (!EMAIL.test(email) || email.length > contactLimits.emailMax) return { ok: false, error: "invalid_request" };
  if (message.length < contactLimits.messageMin || message.length > contactLimits.messageMax) return { ok: false, error: "invalid_request" };
  if (!contactTopics.includes(topic as ContactTopic)) return { ok: false, error: "invalid_request" };
  if (!locales.includes(locale as (typeof locales)[number])) return { ok: false, error: "invalid_request" };
  // Header injection: the email is used as Reply-To and the name in the body only.
  if (/[\r\n]/.test(email) || /[\r\n]/.test(name)) return { ok: false, error: "invalid_request" };
  return { ok: true, value: { name: name || null, email, topic: topic as ContactTopic, message, locale: locale as ContactMessage["locale"] } };
}

/** Bots fill the hidden field or send faster than a person can type; they get a normal-looking answer. */
export function looksAutomated(input: unknown): boolean {
  if (!input || typeof input !== "object") return true;
  const body = input as Record<string, unknown>;
  if (typeof body.website_url === "string" && body.website_url.trim() !== "") return true;
  return typeof body.elapsed_ms !== "number" || body.elapsed_ms < contactLimits.minFillMs;
}

/** First address of X-Forwarded-For as set by the Supabase edge, else the Cloudflare header. */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("cf-connecting-ip") || null;
}

export async function hashIp(ip: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Plain-text body for the team inbox. The subject never contains anything the sender typed. */
export function contactEmail(value: ContactMessage, reference: string): { subject: string; text: string } {
  return {
    subject: `[Balagh] Contact ${value.topic} ${reference}`,
    text: [
      `Reference: ${reference}`,
      `Topic: ${value.topic}`,
      `Language: ${value.locale}`,
      `Name: ${value.name ?? "-"}`,
      `Reply to: ${value.email}`,
      "",
      value.message,
    ].join("\n"),
  };
}
