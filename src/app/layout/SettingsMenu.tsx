import { ArrowRight, Languages, Moon, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { getLanguage } from "@/i18n/languages";
import { cn } from "@/shared/lib/cn";
import { useTheme } from "@/theme/theme";
import { LanguageOptions, ThemeOptions } from "./PreferenceControls";

/** Language and appearance (Aïn Diab Light or Dark, or the device setting), with a link to every setting. */
export function SettingsMenu() {
  const { t, i18n } = useTranslation();
  const { resolvedTheme } = useTheme();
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
          <LanguageOptions name={panelId} />
          <ThemeOptions name={panelId} />
          <Link to="/settings" className="link-underline inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
            {t("settings.all")}
            <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </Link>
        </div>
      )}
    </div>
  );
}
