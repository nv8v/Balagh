// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/languages";

async function loadWith(search: string) {
  window.history.replaceState(null, "", `/faq${search}`);
  // The i18next singleton outlives vi.resetModules(); drop the previous run's listener.
  (await import("i18next")).default.off("languageChanged");
  vi.resetModules();
  const { default: i18n, i18nReady } = await import("@/i18n");
  // Catalogues other than French load lazily; i18next switches language only once it has arrived.
  await i18nReady;
  return i18n;
}

beforeEach(() => window.localStorage.clear());

describe("language from a ?lang= link", () => {
  it("applies for the visit without replacing the saved choice", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");
    const i18n = await loadWith("?lang=ar-MA");
    expect(i18n.language).toBe("ary");
    expect(document.documentElement.lang).toBe("ar-MA");
    expect(document.documentElement.dir).toBe("rtl");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("fr");
  });

  it("still saves a language the person picks afterwards", async () => {
    const i18n = await loadWith("?lang=de");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    await i18n.changeLanguage("es");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("es");
  });

  it("is ignored when unsupported, falling back to the saved choice", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    const i18n = await loadWith("?lang=it");
    expect(i18n.language).toBe("en");
  });
});
