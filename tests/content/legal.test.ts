import { describe, expect, it } from "vitest";
import { legalLoaders } from "@/content/legal";
import { privacySectionIds, retentionRowIds, termsSectionIds, type LegalContent } from "@/content/legal/types";
import { languages } from "@/i18n/languages";

const load = async () =>
  Object.fromEntries(await Promise.all(languages.map(async ({ code }) => [code, (await legalLoaders[code]()).default] as const))) as Record<string, LegalContent>;

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

/** Bracketed blanks such as "[contact address — to be completed]" that the owner must fill in. */
const placeholders = (content: LegalContent) => strings(content).join(" ").match(/\[[^\]]+\]/g) ?? [];

describe("legal texts", () => {
  it("exist in all seven languages with the same sections, anchors and retention rows", async () => {
    const all = await load();
    const reference = all.fr!;
    for (const { code } of languages) {
      const content = all[code]!;
      expect(content.privacy.sections.map((section) => section.id), code).toEqual([...privacySectionIds]);
      expect(content.terms.sections.map((section) => section.id), code).toEqual([...termsSectionIds]);
      expect(content.retention.rows.map((row) => row.id), code).toEqual([...retentionRowIds]);
      for (const [index, section] of content.privacy.sections.entries()) {
        const source = reference.privacy.sections[index]!;
        expect(section.paragraphs.length, `${code} privacy.${section.id}`).toBe(source.paragraphs.length);
        expect(section.items?.length, `${code} privacy.${section.id} items`).toBe(source.items?.length);
      }
      for (const [index, section] of content.terms.sections.entries()) {
        const source = reference.terms.sections[index]!;
        expect(section.paragraphs.length, `${code} terms.${section.id}`).toBe(source.paragraphs.length);
        expect(section.items?.length, `${code} terms.${section.id} items`).toBe(source.items?.length);
      }
    }
  });

  it("have no empty strings and keep every blank the owner must fill in", async () => {
    const all = await load();
    for (const { code } of languages) {
      expect(strings(all[code]).filter((value) => value.trim() === ""), code).toEqual([]);
      expect(placeholders(all[code]!).length, code).toBe(placeholders(all.fr!).length);
    }
  });

  it("disclose every browser storage key the app uses", async () => {
    const all = await load();
    for (const { code } of languages) {
      const storage = strings(all[code]!.privacy.sections.find((section) => section.id === "storage")).join(" ");
      for (const key of ["balagh.theme", "balagh.lang", "balagh.help.report", "balagh.intro", "sb-…-auth-token"]) expect(storage, `${code} ${key}`).toContain(key);
    }
  });

  it("are written in the script of each language", async () => {
    const all = await load();
    for (const code of ["ar", "ary"]) expect(all[code]!.privacy.intro).toMatch(/[\u0600-\u06FF]/);
    expect(all.zgh!.privacy.intro).toMatch(/[\u2D30-\u2D7F]/);
  });
});
