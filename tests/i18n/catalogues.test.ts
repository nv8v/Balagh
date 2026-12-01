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
  it("default to French and offer exactly four languages", () => {
    expect(languages.map((language) => language.code)).toEqual(["fr", "ar", "ary", "en"]);
    expect(detectInitialLanguage(null, [])).toBe("fr");
  });

  it("render Arabic and Darija right-to-left, French and English left-to-right", () => {
    expect(getLanguage("ar").dir).toBe("rtl");
    expect(getLanguage("ary").dir).toBe("rtl");
    expect(getLanguage("fr").dir).toBe("ltr");
    expect(getLanguage("en").dir).toBe("ltr");
  });

  it("prefer the saved choice, then a supported browser language", () => {
    expect(detectInitialLanguage("ary", ["en-US"])).toBe("ary");
    expect(detectInitialLanguage(null, ["ar-MA", "fr"])).toBe("ary");
    expect(detectInitialLanguage(null, ["ar-EG"])).toBe("ar");
    expect(detectInitialLanguage(null, ["de-DE", "en-GB"])).toBe("en");
    expect(detectInitialLanguage("xx", ["de"])).toBe("fr");
  });

  it("format Darija with Moroccan conventions rather than falling back to en-US", () => {
    expect(getLanguage("ary").intlLocale).toBe("ar-MA");
    const date = new Intl.DateTimeFormat(getLanguage("ary").intlLocale, { month: "long", timeZone: "UTC" }).format(new Date("2026-08-15"));
    expect(date).toBe("غشت");
  });
});
