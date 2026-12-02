import { useCallback, useSyncExternalStore } from "react";

export const THEME_STORAGE_KEY = "balagh.theme";
export const themePreferences = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof themePreferences)[number];
export type ResolvedTheme = "light" | "dark";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (themePreferences as readonly string[]).includes(value);
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

function readPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function readSystemDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

function apply() {
  document.documentElement.setAttribute("data-theme", resolveTheme(readPreference(), readSystemDark()));
}

function subscribe(listener: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = () => {
    apply();
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      apply();
      listener();
    }
  };
  listeners.add(listener);
  media.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Theme preference (system / light / dark), persisted and applied to <html data-theme>. */
export function useTheme() {
  const preference = useSyncExternalStore(subscribe, readPreference);
  const systemDark = useSyncExternalStore(subscribe, readSystemDark);

  const setPreference = useCallback((next: ThemePreference) => {
    try {
      if (next === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
      else window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable: applies for this session only.
    }
    apply();
    listeners.forEach((listener) => listener());
  }, []);

  return { preference, resolvedTheme: resolveTheme(preference, systemDark), setPreference };
}
