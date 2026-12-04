import { useTranslation } from "react-i18next";
import type { Labels, LocaleCode } from "@/data/database.types";
import { getLanguage, isLocaleCode } from "./languages";

const TIME_ZONE = "Africa/Casablanca";

function intl(locale: string) {
  return getLanguage(locale).intlLocale;
}

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intl(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
    numberingSystem: "latn",
  }).format(new Date(iso));
}

export function formatDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intl(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
    numberingSystem: "latn",
  }).format(new Date(iso));
}

export function formatShortDay(isoDay: string, locale: string): string {
  return new Intl.DateTimeFormat(intl(locale), { day: "numeric", month: "short", timeZone: "UTC", numberingSystem: "latn" }).format(
    new Date(`${isoDay}T00:00:00Z`),
  );
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(intl(locale), { numberingSystem: "latn" }).format(value);
}

/** Picks a database label in the active language, then the language's fallback, then French. */
export function pickLabel(labels: Labels | null | undefined, locale: string): string {
  if (!labels) return "";
  const code: LocaleCode = isLocaleCode(locale) ? locale : "fr";
  return labels[code] || labels[getLanguage(code).labelFallback] || labels.fr;
}

/** Locale-aware helpers bound to the current i18next language. */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  return {
    locale,
    date: (iso: string) => formatDate(iso, locale),
    dateTime: (iso: string) => formatDateTime(iso, locale),
    day: (isoDay: string) => formatShortDay(isoDay, locale),
    number: (value: number) => formatNumber(value, locale),
    label: (labels: Labels | null | undefined) => pickLabel(labels, locale),
  };
}
