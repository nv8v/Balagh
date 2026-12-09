/**
 * Sends one email through Resend (https://resend.com) using RESEND_API_KEY and EMAIL_FROM.
 * Returns a status only: the caller logs codes, never the recipient or the content.
 */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export type SendResult = { ok: true } | { ok: false; reason: "not_configured" | "rejected" | "unreachable"; status?: number };

export async function sendEmail(email: OutgoingEmail, env: { apiKey?: string; from?: string }, fetcher: typeof fetch = fetch): Promise<SendResult> {
  if (!env.apiKey || !env.from) return { ok: false, reason: "not_configured" };
  try {
    const response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        ...(email.html ? { html: email.html } : {}),
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        ...(email.headers ? { headers: email.headers } : {}),
      }),
    });
    return response.ok ? { ok: true } : { ok: false, reason: "rejected", status: response.status };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
