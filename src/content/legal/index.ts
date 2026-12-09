import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { LocaleCode } from "@/data/database.types";
import { defaultLanguage, isLocaleCode } from "@/i18n/languages";
import type { LegalContent } from "./types";

export const legalLoaders: Record<LocaleCode, () => Promise<{ default: LegalContent }>> = {
  fr: () => import("./fr"),
  ar: () => import("./ar"),
  ary: () => import("./ary"),
  zgh: () => import("./zgh"),
  en: () => import("./en"),
  es: () => import("./es"),
  de: () => import("./de"),
};

/** Legal texts in the current interface language, downloaded on first use. */
export function useLegalContent() {
  const { i18n } = useTranslation();
  const code: LocaleCode = isLocaleCode(i18n.language) ? i18n.language : defaultLanguage;
  return useQuery({
    queryKey: ["legal-content", code],
    queryFn: async () => (await legalLoaders[code]()).default,
    staleTime: Infinity,
  });
}
