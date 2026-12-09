import i18next from "i18next";
import ICU from "i18next-icu";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar.json";
import ary from "./locales/ary.json";
import de from "./locales/de.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import zgh from "./locales/zgh.json";
import { LANGUAGE_STORAGE_KEY, defaultLanguage, detectInitialLanguage, getLanguage, languageFromQuery, languages } from "./languages";

export const resources = {
  fr: { translation: fr },
  ar: { translation: ar },
  ary: { translation: ary },
  zgh: { translation: zgh },
  en: { translation: en },
  es: { translation: es },
  de: { translation: de },
} as const;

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

void i18next
  .use(new ICU({ parseLngForICU: (lng: string) => getLanguage(lng).intlLocale }))
  .use(initReactI18next)
  .init({
    resources,
    lng: initial,
    fallbackLng: defaultLanguage,
    supportedLngs: languages.map((language) => language.code),
    interpolation: { escapeValue: false },
    returnNull: false,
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
