import i18next, { type BackendModule, type ResourceKey } from "i18next";
import ICU from "i18next-icu";
import { initReactI18next } from "react-i18next";
import type { LocaleCode } from "@/data/database.types";
import fr from "./locales/fr.json";
import { LANGUAGE_STORAGE_KEY, defaultLanguage, detectInitialLanguage, getLanguage, languageFromQuery, languages } from "./languages";

/** French is the fallback and ships in the main bundle; the other catalogues are fetched when chosen. */
const catalogueLoaders: Record<Exclude<LocaleCode, "fr">, () => Promise<{ default: ResourceKey }>> = {
  ar: () => import("./locales/ar.json"),
  ary: () => import("./locales/ary.json"),
  zgh: () => import("./locales/zgh.json"),
  en: () => import("./locales/en.json"),
  es: () => import("./locales/es.json"),
  de: () => import("./locales/de.json"),
};

const lazyCatalogues: BackendModule = {
  type: "backend",
  init() {},
  read(language, _namespace, callback) {
    const load = catalogueLoaders[language as keyof typeof catalogueLoaders];
    if (!load) return callback(null, {});
    load().then(
      (module) => callback(null, module.default),
      (error: Error) => callback(error, false),
    );
  },
};

function readSavedLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function applyDocumentLanguage(code: string) {
  const language = getLanguage(code);
  document.documentElement.lang = language.htmlLang;
  document.documentElement.dir = language.dir;
}

// A `?lang=` link (search engines, shared links) wins for this visit but is not saved,
// so it never overrides the language the person picked themselves on a later visit.
const requested = languageFromQuery(window.location.search);
const initial = requested ?? detectInitialLanguage(readSavedLanguage(), navigator.languages ?? [navigator.language]);
let skipSavingInitial = requested !== null;

/** Resolves once the initial catalogue is loaded; main.tsx waits for it so the first paint is in the right language. */
export const i18nReady = i18next
  .use(lazyCatalogues)
  .use(new ICU({ parseLngForICU: (lng: string) => getLanguage(lng).intlLocale }))
  .use(initReactI18next)
  .init({
    resources: { fr: { translation: fr } },
    partialBundledLanguages: true,
    lng: initial,
    fallbackLng: defaultLanguage,
    supportedLngs: languages.map((language) => language.code),
    interpolation: { escapeValue: false },
    returnNull: false,
    react: { useSuspense: false },
  });

applyDocumentLanguage(initial);
i18next.on("languageChanged", (code) => {
  applyDocumentLanguage(code);
  if (skipSavingInitial) {
    skipSavingInitial = false;
    if (code === initial) return;
  }
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch {
    // Storage unavailable (private mode): the choice lasts for this session.
  }
});

export default i18next;
