import { Check, Languages, Monitor, Moon, Palette as PaletteIcon, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { getLanguage, languages } from "@/i18n/languages";
import { cn } from "@/shared/lib/cn";
import { palettes, themePreferences, usePalette, useTheme, type ThemePreference } from "@/theme/theme";

const themeIcons: Record<ThemePreference, typeof Sun> = { system: Monitor, light: Sun, dark: Moon };

const optionFocus = "has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus";

/** Language, light/dark mode and colour theme. Switching language re-renders the whole app in place. */
export function SettingsMenu() {
  const { t, i18n } = useTranslation();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const { palette, setPalette } = usePalette();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const [openedOn, setOpenedOn] = useState(pathname);
  // Navigating elsewhere closes the menu.
  if (open && openedOn !== pathname) {
    setOpen(false);
    setOpenedOn(pathname);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const ThemeIcon = resolvedTheme === "dark" ? Moon : Sun;

  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpenedOn(pathname);
          setOpen((value) => !value);
        }}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
          open ? "border-border-strong bg-surface-muted" : "border-border hover:border-border-strong hover:bg-surface-muted",
        )}
      >
        <Languages aria-hidden className="size-5" />
        <span className="hidden sm:inline">{getLanguage(i18n.language).nativeName}</span>
        <span aria-hidden className="h-4 w-px bg-border-strong" />
        <ThemeIcon aria-hidden className="size-5" />
        <span className="sr-only">{t("settings.open")}</span>
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("settings.open")}
          className={cn(
            "fixed inset-x-3 top-[4.25rem] z-50 max-h-[calc(100dvh-6rem)] space-y-6 overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-pop animate-fade-rise",
            "sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-96",
          )}
        >
          <fieldset className="space-y-1">
            <legend className="mb-2 text-sm font-semibold text-text-muted">{t("settings.language")}</legend>
            <div className="grid grid-cols-2 gap-1">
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
                      name={`${panelId}-language`}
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
                      name={`${panelId}-theme`}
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

          <fieldset>
            <legend className="mb-2 flex items-center gap-2 text-sm font-semibold text-text-muted">
              <PaletteIcon aria-hidden className="size-4" />
              {t("settings.palette")}
            </legend>
            <div className="grid grid-cols-2 gap-1.5">
              {palettes.map((option) => (
                <label
                  key={option}
                  data-swatch={option}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 text-sm transition-colors",
                    optionFocus,
                    palette === option ? "border-primary bg-accent font-semibold text-on-accent" : "border-transparent hover:bg-surface-muted",
                  )}
                >
                  <input
                    type="radio"
                    name={`${panelId}-palette`}
                    value={option}
                    checked={palette === option}
                    onChange={() => setPalette(option)}
                    className="sr-only"
                  />
                  <span aria-hidden className="grid size-7 shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-border">
                    <span className="bg-(--swatch-1)" />
                    <span className="bg-(--swatch-2)" />
                    <span className="bg-(--swatch-3)" />
                    <span className="bg-(--swatch-4)" />
                  </span>
                  <span className="min-w-0 truncate">{t(`settings.palette_${option}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </div>
  );
}
