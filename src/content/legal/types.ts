/**
 * Long-form legal texts. They live outside the i18n catalogues so the seven languages are only
 * downloaded when a legal page is opened. `tests/content/legal.test.ts` keeps them in step.
 */
export interface LegalSection {
  /** Stable anchor, identical in every language (e.g. "storage" for /privacy#storage). */
  id: string;
  title: string;
  paragraphs: string[];
  items?: string[];
}

export interface LegalText {
  title: string;
  intro: string;
  sections: LegalSection[];
}

export interface RetentionRow {
  id: string;
  data: string;
  period: string;
  note: string;
}

export interface LegalContent {
  /** Shown above every legal text until a lawyer has approved it. */
  draftNotice: string;
  contentsLabel: string;
  privacy: LegalText;
  terms: LegalText;
  retention: {
    title: string;
    intro: string;
    columns: { data: string; period: string; note: string };
    rows: RetentionRow[];
  };
}

export const privacySectionIds = [
  "controller",
  "collect",
  "purposes",
  "public",
  "photos-location",
  "staff-access",
  "publication",
  "emails",
  "storage",
  "processors",
  "security",
  "rights",
  "changes",
] as const;

export const termsSectionIds = [
  "purpose",
  "account",
  "content",
  "privacy",
  "moderation",
  "licence",
  "availability",
  "closing",
  "law",
] as const;

export const retentionRowIds = ["account", "reports", "photos", "history", "emails", "contact", "security", "browser"] as const;
