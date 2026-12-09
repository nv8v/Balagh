/**
 * Status-change emails in the seven interface languages. Built only from what
 * public.claim_status_email() returns: no coordinates, address, description, name or internal note.
 * Status labels must match `status.*` in src/i18n/locales (checked by tests/domain/status-email.test.ts).
 */
export const emailLocales = ["fr", "ar", "ary", "zgh", "en", "es", "de"] as const;
export type EmailLocale = (typeof emailLocales)[number];
export const reportStatuses = ["submitted", "under_review", "accepted", "in_progress", "resolved", "rejected"] as const;
export type ReportStatus = (typeof reportStatuses)[number];

/** Same values as `htmlLang`, `dir` and `labelFallback` in src/i18n/languages.ts. */
export const emailLocaleMeta: Record<EmailLocale, { htmlLang: string; dir: "ltr" | "rtl"; labelFallback: "fr" | "ar" | "ary" | "en" }> = {
  fr: { htmlLang: "fr", dir: "ltr", labelFallback: "fr" },
  ar: { htmlLang: "ar", dir: "rtl", labelFallback: "ar" },
  ary: { htmlLang: "ar-MA", dir: "rtl", labelFallback: "ary" },
  zgh: { htmlLang: "zgh", dir: "ltr", labelFallback: "fr" },
  en: { htmlLang: "en", dir: "ltr", labelFallback: "en" },
  es: { htmlLang: "es", dir: "ltr", labelFallback: "fr" },
  de: { htmlLang: "de", dir: "ltr", labelFallback: "en" },
};

interface Strings {
  status: Record<ReportStatus, string>;
  subject: (reference: string, status: string) => string;
  intro: (reference: string, category: string, status: string) => string;
  noteLabel: string;
  view: string;
  why: string;
  unsubscribe: string;
  privacy: string;
}

export const emailStrings: Record<EmailLocale, Strings> = {
  fr: {
    status: { submitted: "Envoyé", under_review: "En examen", accepted: "Accepté", in_progress: "En cours", resolved: "Résolu", rejected: "Rejeté" },
    subject: (ref, status) => `Signalement ${ref} : ${status}`,
    intro: (ref, category, status) => `Le statut de votre signalement ${ref} (${category}) est maintenant : ${status}.`,
    noteLabel: "Message du service :",
    view: "Suivre mon signalement",
    why: "Vous recevez ce message car les emails de suivi sont activés pour votre compte Balagh. Merci de ne pas y répondre.",
    unsubscribe: "Ne plus recevoir ces emails",
    privacy: "Confidentialité",
  },
  ar: {
    status: { submitted: "مُرسَل", under_review: "قيد الدراسة", accepted: "مقبول", in_progress: "قيد الإنجاز", resolved: "تمت المعالجة", rejected: "مرفوض" },
    subject: (ref, status) => `البلاغ ${ref}: ${status}`,
    intro: (ref, category, status) => `أصبحت حالة بلاغك ${ref} (${category}): ${status}.`,
    noteLabel: "رسالة من المصلحة:",
    view: "تتبّع بلاغي",
    why: "تتوصل بهذه الرسالة لأن رسائل التتبع مفعّلة في حسابك على بلاغ. يرجى عدم الرد عليها.",
    unsubscribe: "إيقاف هذه الرسائل",
    privacy: "الخصوصية",
  },
  ary: {
    status: { submitted: "تصيفط", under_review: "كيتشاف", accepted: "تقبل", in_progress: "الخدمة جارية", resolved: "تحلّ", rejected: "ما تقبلش" },
    subject: (ref, status) => `البلاغ ${ref}: ${status}`,
    intro: (ref, category, status) => `الحالة ديال البلاغ ديالك ${ref} (${category}) ولّات: ${status}.`,
    noteLabel: "ميساج من المصلحة:",
    view: "تبّع البلاغ ديالي",
    why: "وصلك هاد الميساج حيت الإيمايلات ديال التتبع مفعّلين فالحساب ديالك فبلاغ. عافاك ما تجاوبش عليه.",
    unsubscribe: "حبّس هاد الإيمايلات",
    privacy: "الخصوصية ديالك",
  },
  zgh: {
    status: { submitted: "ⵢⵓⵣⵏ", under_review: "ⴷⴳ ⵓⵙⵙⵉⴼⴹ", accepted: "ⵉⵜⵜⵓⵇⴱⴰⵍ", in_progress: "ⴷⴳ ⵓⵙⵎⵔⵙ", resolved: "ⵉⵜⵜⵓⵙⴳⴳⴷ", rejected: "ⵉⵜⵜⵓⴳⴷⵍ" },
    subject: (ref, status) => `ⴰⵏⵖⵎⵉⵙ ${ref}: ${status}`,
    intro: (ref, category, status) => `ⴰⴷⴷⴰⴷ ⵏ ⵓⵏⵖⵎⵉⵙ ⵏⵏⴽ ${ref} (${category}) ⵉⴳⴰ ⵖⵉⵍⴰ: ${status}.`,
    noteLabel: "ⵜⵓⵣⵉⵏⵜ ⵙⴳ ⵜⵏⴰⴼⵓⵜ:",
    view: "ⴹⴼⵓⵔ ⴰⵏⵖⵎⵉⵙ ⵉⵏⵓ",
    why: "ⵜⵍⴽⵎ ⴽ ⵜⵓⵣⵉⵏⵜ ⴰⴷ ⴰⵛⴽⵓ ⵜⵉⵣⵉⵏⵉⵏ ⵏ ⵓⴹⴼⴰⵕ ⵔⵥⵎⵏⵜ ⴳ ⵓⵎⵉⴹⴰⵏ ⵏⵏⴽ ⴳ ⴱⵍⴰⵖ. ⵓⵔ ⵜⵔⴰⵔ ⴼⵍⵍⴰⵙ.",
    unsubscribe: "ⵙⴱⴷⴷ ⵜⵉⵣⵉⵏⵉⵏ ⴰⴷ",
    privacy: "ⵜⵓⴷⵔⵉⵜ ⵜⵓⵙⵍⵉⴳⵜ",
  },
  en: {
    status: { submitted: "Submitted", under_review: "Under review", accepted: "Accepted", in_progress: "In progress", resolved: "Resolved", rejected: "Rejected" },
    subject: (ref, status) => `Report ${ref}: ${status}`,
    intro: (ref, category, status) => `The status of your report ${ref} (${category}) is now: ${status}.`,
    noteLabel: "Message from the department:",
    view: "Follow my report",
    why: "You get this email because status emails are on for your Balagh account. Please do not reply.",
    unsubscribe: "Stop these emails",
    privacy: "Privacy",
  },
  es: {
    status: { submitted: "Enviado", under_review: "En revisión", accepted: "Aceptado", in_progress: "En curso", resolved: "Resuelto", rejected: "Rechazado" },
    subject: (ref, status) => `Aviso ${ref}: ${status}`,
    intro: (ref, category, status) => `El estado de tu aviso ${ref} (${category}) es ahora: ${status}.`,
    noteLabel: "Mensaje del servicio:",
    view: "Seguir mi aviso",
    why: "Recibes este correo porque los avisos de estado están activados en tu cuenta de Balagh. No respondas a este mensaje.",
    unsubscribe: "Dejar de recibir estos correos",
    privacy: "Privacidad",
  },
  de: {
    status: { submitted: "Eingereicht", under_review: "In Prüfung", accepted: "Angenommen", in_progress: "In Arbeit", resolved: "Erledigt", rejected: "Abgelehnt" },
    subject: (ref, status) => `Meldung ${ref}: ${status}`,
    intro: (ref, category, status) => `Der Status Ihrer Meldung ${ref} (${category}) ist jetzt: ${status}.`,
    noteLabel: "Nachricht der Abteilung:",
    view: "Meine Meldung verfolgen",
    why: "Sie erhalten diese E-Mail, weil Status-E-Mails für Ihr Balagh-Konto aktiviert sind. Bitte antworten Sie nicht darauf.",
    unsubscribe: "Diese E-Mails abbestellen",
    privacy: "Datenschutz",
  },
};

/** The fields returned by public.claim_status_email(). */
export interface StatusEmailClaim {
  outbox_id: number;
  recipient_id: string;
  locale: string;
  report_id: string;
  reference: string;
  category_labels: Record<string, string> | null;
  from_status: string | null;
  to_status: string;
  note: string | null;
  changed_at: string;
}

export interface StatusEmailLinks {
  /** Public site address ending with "/", e.g. https://nv8v.github.io/Balagh/ */
  siteUrl: string;
  /** Base for RFC 8058 one-click unsubscribe, e.g. https://<project>.supabase.co/functions/v1 */
  functionsUrl: string;
  unsubscribeToken: string;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Single line, bounded, no control characters: keeps subjects and headers well-formed. */
// eslint-disable-next-line no-control-regex -- stripping control characters is the point
const clean = (value: string, max: number) => value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);

export function emailLocale(value: string): EmailLocale {
  return (emailLocales as readonly string[]).includes(value) ? (value as EmailLocale) : "fr";
}

export function isReportStatus(value: unknown): value is ReportStatus {
  return typeof value === "string" && (reportStatuses as readonly string[]).includes(value);
}

export function renderStatusEmail(claim: StatusEmailClaim, links: StatusEmailLinks): RenderedEmail {
  if (!isReportStatus(claim.to_status)) throw new Error("invalid_status");
  if (!/^https:\/\/.+\/$/.test(links.siteUrl)) throw new Error("invalid_site_url");
  const locale = emailLocale(claim.locale);
  const meta = emailLocaleMeta[locale];
  const t = emailStrings[locale];
  const status = t.status[claim.to_status];
  const reference = clean(claim.reference, 20);
  const labels = claim.category_labels ?? {};
  const category = clean(labels[meta.labelFallback] ?? labels.fr ?? "", 80);
  const note = claim.note ? claim.note.replace(/\r\n?/g, "\n").trim().slice(0, 1000) : null;

  const lang = `lang=${encodeURIComponent(meta.htmlLang)}`;
  const reportUrl = `${links.siteUrl}my-reports/${encodeURIComponent(claim.report_id)}?${lang}`;
  const privacyUrl = `${links.siteUrl}privacy?${lang}`;
  const token = encodeURIComponent(links.unsubscribeToken);
  const unsubscribePage = `${links.siteUrl}unsubscribe?token=${token}&${lang}`;
  const oneClick = `${links.functionsUrl.replace(/\/$/, "")}/unsubscribe?token=${token}`;

  const intro = t.intro(reference, category, status);
  const text = [
    intro,
    ...(note ? ["", t.noteLabel, note] : []),
    "",
    `${t.view}: ${reportUrl}`,
    "",
    "--",
    t.why,
    `${t.unsubscribe}: ${unsubscribePage}`,
    `${t.privacy}: ${privacyUrl}`,
  ].join("\n");

  const paragraph = (content: string, style = "") => `<p style="margin:0 0 16px;${style}">${content}</p>`;
  const html = `<!doctype html>
<html lang="${meta.htmlLang}" dir="${meta.dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(t.subject(reference, status))}</title></head>
<body style="margin:0;padding:24px;background:#f6f6f4;color:#1c1c1a;font-family:system-ui,'Segoe UI','Noto Sans Tifinagh',Tahoma,Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:24px">
${paragraph(escapeHtml(intro))}
${note ? paragraph(`<strong>${escapeHtml(t.noteLabel)}</strong><br>${escapeHtml(note).replace(/\n/g, "<br>")}`) : ""}
${paragraph(`<a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#0b5d4b;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px">${escapeHtml(t.view)}</a>`)}
<hr style="border:none;border-top:1px solid #e2e2dc;margin:24px 0">
${paragraph(escapeHtml(t.why), "font-size:14px;color:#55554f")}
${paragraph(`<a href="${escapeHtml(unsubscribePage)}" style="color:#0b5d4b">${escapeHtml(t.unsubscribe)}</a> · <a href="${escapeHtml(privacyUrl)}" style="color:#0b5d4b">${escapeHtml(t.privacy)}</a>`, "font-size:14px")}
</div>
</body>
</html>`;

  return {
    subject: clean(t.subject(reference, status), 150),
    text,
    html,
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
