import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectInitialLanguage, getLanguage, languages } from "@/i18n/languages";
import { checkI18n, loadCatalogues } from "../../scripts/check-i18n";

describe("translation catalogues", () => {
  it("are complete, identical in structure, valid ICU and cover every key used in code", () => {
    expect(checkI18n()).toEqual([]);
  });

  it("write Darija naturally instead of copying Modern Standard Arabic", () => {
    const { ar, ary } = loadCatalogues();
    const keys = Object.keys(ar!);
    const identical = keys.filter((key) => ar![key] === ary![key] && /[\u0600-\u06FF]/.test(ar![key]!));
    expect(identical.length / keys.length).toBeLessThan(0.15);
  });

  it("write Arabic and Darija in Arabic script", () => {
    const catalogues = loadCatalogues();
    for (const code of ["ar", "ary"]) {
      const latinOnly = Object.entries(catalogues[code]!).filter(
        ([key, value]) => !/[\u0600-\u06FF]/.test(value) && key !== "filters.searchPlaceholder",
      );
      expect(latinOnly, code).toEqual([]);
    }
  });
});

describe("languages", () => {
  it("default to French and offer the seven interface languages", () => {
    expect(languages.map((language) => language.code)).toEqual(["fr", "ar", "ary", "zgh", "en", "es", "de"]);
    expect(detectInitialLanguage(null, [])).toBe("fr");
  });

  it("match the locale_code enum in the database migrations", () => {
    const migrations = readdirSync(join(process.cwd(), "supabase/migrations"))
      .map((file) => readFileSync(join(process.cwd(), "supabase/migrations", file), "utf8"))
      .join("\n");
    const created = migrations.match(/create type public\.locale_code as enum \(([^)]*)\)/)![1]!.match(/'(\w+)'/g)!;
    const added = [...migrations.matchAll(/alter type public\.locale_code add value if not exists '(\w+)'/g)].map((m) => `'${m[1]}'`);
    expect([...created, ...added].map((code) => code.slice(1, -1)).sort()).toEqual(languages.map((language) => language.code).sort());
  });

  it("render Arabic and Darija right-to-left, every other language left-to-right", () => {
    expect(getLanguage("ar").dir).toBe("rtl");
    expect(getLanguage("ary").dir).toBe("rtl");
    for (const code of ["fr", "zgh", "en", "es", "de"]) expect(getLanguage(code).dir).toBe("ltr");
  });

  it("write Amazigh in Tifinagh", () => {
    const { zgh } = loadCatalogues();
    const withoutTifinagh = Object.entries(zgh!).filter(([key, value]) => !/[\u2D30-\u2D7F]/.test(value) && key !== "filters.searchPlaceholder");
    expect(withoutTifinagh).toEqual([]);
  });

  it("prefer the saved choice, then a supported browser language", () => {
    expect(detectInitialLanguage("ary", ["en-US"])).toBe("ary");
    expect(detectInitialLanguage(null, ["ar-MA", "fr"])).toBe("ary");
    expect(detectInitialLanguage(null, ["ar-EG"])).toBe("ar");
    expect(detectInitialLanguage(null, ["de-DE", "en-GB"])).toBe("de");
    expect(detectInitialLanguage(null, ["es-MX"])).toBe("es");
    expect(detectInitialLanguage(null, ["tzm-MA"])).toBe("zgh");
    expect(detectInitialLanguage(null, ["it-IT", "en-GB"])).toBe("en");
    expect(detectInitialLanguage("xx", ["de"])).toBe("de");
    expect(detectInitialLanguage("xx", ["pt"])).toBe("fr");
  });

  it("fall back to a language that reference-data labels provide", () => {
    for (const language of languages) expect(["fr", "ar", "ary", "en"]).toContain(language.labelFallback);
  });

  it("format Darija with Moroccan conventions rather than falling back to en-US", () => {
    expect(getLanguage("ary").intlLocale).toBe("ar-MA");
    const date = new Intl.DateTimeFormat(getLanguage("ary").intlLocale, { month: "long", timeZone: "UTC" }).format(new Date("2026-08-15"));
    expect(date).toBe("غشت");
  });
});
