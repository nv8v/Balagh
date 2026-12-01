import type { LocaleCode } from "@/data/database.types";

export interface LanguageDefinition {
  code: LocaleCode;
  nativeName: string;
  dir: "ltr" | "rtl";
  /** Value for <html lang>. */
  htmlLang: string;
  /**
   * Locale for Intl and ICU formatting. Darija uses ar-MA because runtimes ship
   * no CLDR data for "ary" and would silently fall back to en-US.
   */
  intlLocale: string;
}

export const languages: readonly LanguageDefinition[] = [
  { code: "fr", nativeName: "Français", dir: "ltr", htmlLang: "fr", intlLocale: "fr-MA" },
  { code: "ar", nativeName: "العربية", dir: "rtl", htmlLang: "ar", intlLocale: "ar-MA" },
  { code: "ary", nativeName: "الدارجة", dir: "rtl", htmlLang: "ar-MA", intlLocale: "ar-MA" },
  { code: "en", nativeName: "English", dir: "ltr", htmlLang: "en", intlLocale: "en-GB" },
];

export const defaultLanguage: LocaleCode = "fr";
export const LANGUAGE_STORAGE_KEY = "balagh.lang";

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === "string" && languages.some((language) => language.code === value);
}

export function getLanguage(code: string): LanguageDefinition {
  return languages.find((language) => language.code === code) ?? languages[0]!;
}

/** Saved choice first, then (first visit only) a supported browser language, then French. */
export function detectInitialLanguage(saved: string | null, browserLanguages: readonly string[]): LocaleCode {
  if (isLocaleCode(saved)) return saved;
  for (const tag of browserLanguages) {
    const lower = tag.toLowerCase();
    if (lower === "ar-ma") return "ary";
    const primary = lower.split("-")[0];
    if (isLocaleCode(primary)) return primary;
  }
  return defaultLanguage;
}
