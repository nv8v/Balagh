import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { languages } from "@/i18n/languages";
import { cn } from "@/shared/lib/cn";
import { themePreferences, useTheme, type ThemePreference } from "@/theme/theme";

const themeIcons: Record<ThemePreference, typeof Sun> = { system: Monitor, light: Sun, dark: Moon };

const optionFocus = "has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus";

/** The seven interface languages as a radio group. Switching re-renders the whole app in place. */
export function LanguageOptions({ name, columns = 2 }: { name: string; columns?: 2 | 3 }) {
  const { t, i18n } = useTranslation();
  return (
    <fieldset className="space-y-1">
      <legend className="mb-2 text-sm font-semibold text-text-muted">{t("settings.language")}</legend>
      <div className={cn("grid gap-1", columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
        {languages.map((language) => {
          const current = language.code === i18n.language;
          return (
            <label
              key={language.code}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 transition-colors",
                optionFocus,
                current ? "bg-accent font-semibold text-on-accent" : "hover:bg-surface-muted",
              )}
            >
              <input
                type="radio"
                name={`${name}-language`}
                value={language.code}
                checked={current}
                onChange={() => void i18n.changeLanguage(language.code)}
                className="sr-only"
              />
              <span lang={language.htmlLang} dir={language.dir}>
                {language.nativeName}
              </span>
              {current && <Check aria-hidden className="size-4 shrink-0" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Aïn Diab Light, Aïn Diab Dark or the device setting. */
export function ThemeOptions({ name }: { name: string }) {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-text-muted">{t("settings.theme")}</legend>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1">
        {themePreferences.map((option) => {
          const Icon = themeIcons[option];
          return (
            <label
              key={option}
              className={cn(
                "flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg text-sm font-medium text-text-muted transition-colors",
                "hover:text-text has-checked:bg-surface has-checked:text-text has-checked:shadow-card",
                optionFocus,
              )}
            >
              <input
                type="radio"
                name={`${name}-theme`}
                value={option}
                checked={preference === option}
                onChange={() => setPreference(option)}
                className="sr-only"
              />
              <Icon aria-hidden className="size-5" />
              {t(`settings.theme_${option}`)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
