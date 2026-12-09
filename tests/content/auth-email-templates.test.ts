import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { languages } from "@/i18n/languages";
import {
  authEmailSubjects,
  authEmailTexts,
  authEmailTypes,
  buildAuthEmailTemplate,
  templatesDir,
} from "../../scripts/auth-email-templates";

/** Mimics the Go template's if / else-if chain on `$locale`. */
function pick(template: string, locale: string): string {
  const parts = template.split(/\{\{ (?:if|else if) eq \$locale "([a-z]+)" \}\}|\{\{ else \}\}|\{\{ end \}\}/);
  // Captures alternate with blocks; the `else` marker captures nothing and precedes the fallback block.
  for (let i = 1; i < parts.length - 1; i += 2) if (parts[i] === locale || parts[i] === undefined) return parts[i + 1]!;
  throw new Error("no fallback branch");
}

describe("auth email templates", () => {
  it("are committed up to date (run `npm run email-templates`)", () => {
    for (const type of authEmailTypes) expect(readFileSync(join(templatesDir, `${type}.html`), "utf8"), type).toBe(buildAuthEmailTemplate(type));
  });

  it("are registered in config.toml with the documented subjects", () => {
    const config = readFileSync(join(process.cwd(), "supabase/config.toml"), "utf8");
    for (const type of authEmailTypes) {
      expect(config, type).toContain(`[auth.email.template.${type}]\nsubject = "${authEmailSubjects[type]}"\ncontent_path = "./supabase/templates/${type}.html"`);
      expect(existsSync(join(templatesDir, `${type}.html`))).toBe(true);
    }
  });

  it("answer in every interface language with the right direction, and in French otherwise", () => {
    for (const type of authEmailTypes) {
      const template = buildAuthEmailTemplate(type);
      expect(template.startsWith('{{ $locale := printf "%v" .Data.preferred_locale }}')).toBe(true);
      for (const language of languages) {
        const block = pick(template, language.code);
        expect(block, `${type} ${language.code}`).toContain(`<html lang="${language.htmlLang}" dir="${language.dir}">`);
        expect(block).toContain(authEmailTexts[language.code].emails[type].heading);
      }
      expect(pick(template, "<no value>")).toContain('<html lang="fr" dir="ltr">');
      expect(pick(template, "it")).toContain('<html lang="fr" dir="ltr">');
    }
  });

  it("carry the action, the privacy link and the email preferences link in each language", () => {
    for (const type of authEmailTypes) {
      for (const language of languages) {
        const block = pick(buildAuthEmailTemplate(type), language.code);
        expect(block, `${type} ${language.code}`).toContain(type === "reauthentication" ? "{{ .Token }}" : 'href="{{ .ConfirmationURL }}"');
        expect(block).toContain(`href="{{ .SiteURL }}privacy?lang=${language.htmlLang}"`);
        expect(block).toContain(`href="{{ .SiteURL }}settings?lang=${language.htmlLang}#notifications"`);
      }
    }
  });

  it("contain no personal data and no tracking", () => {
    for (const type of authEmailTypes) {
      const template = buildAuthEmailTemplate(type);
      expect(template).not.toMatch(/\{\{\s*\.(Email|NewEmail|Data\.display_name|TokenHash)\b/);
      expect(template).not.toMatch(/<img|<script|https?:\/\/(?!www\.w3\.org)/);
    }
  });

  it("have no empty text and a button everywhere except for the code", () => {
    for (const language of languages) {
      const texts = authEmailTexts[language.code];
      for (const value of [texts.footer, texts.privacy, texts.preferences]) expect(value.trim()).not.toBe("");
      for (const type of authEmailTypes) {
        const email = texts.emails[type];
        for (const value of [email.heading, email.body, email.ignore]) expect(value.trim(), `${language.code} ${type}`).not.toBe("");
        expect(Boolean(email.action), `${language.code} ${type}`).toBe(type !== "reauthentication");
      }
    }
  });
});
