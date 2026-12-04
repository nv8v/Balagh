import { useCallback, useSyncExternalStore } from "react";

export const THEME_STORAGE_KEY = "balagh.theme";
export const PALETTE_STORAGE_KEY = "balagh.palette";
export const themePreferences = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof themePreferences)[number];
export type ResolvedTheme = "light" | "dark";

/** Colour palettes. Their tokens live in styles/app.css (atlantic) and styles/themes.css (the rest). */
export const palettes = [
  "atlantic",
  "casablanca",
  "corniche",
  "hassan",
  "medina",
  "habous",
  "aindiab",
  "port",
  "lighthouse",
  "oasis",
  "atlas",
  "maarif",
  "rain",
  "garden",
  "clay",
  "kingdom",
  "paper-ink",
  "night-market",
  "signal",
  "white-city",
] as const;
export type Palette = (typeof palettes)[number];
export const defaultPalette: Palette = "atlantic";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (themePreferences as readonly string[]).includes(value);
}

export function isPalette(value: unknown): value is Palette {
  return typeof value === "string" && (palettes as readonly string[]).includes(value);
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: applies for this session only.
  }
}

function readPreference(): ThemePreference {
  const stored = readStorage(THEME_STORAGE_KEY);
  return isThemePreference(stored) ? stored : "system";
}

function readPalette(): Palette {
  const stored = readStorage(PALETTE_STORAGE_KEY);
  return isPalette(stored) ? stored : defaultPalette;
}

function readSystemDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

function apply() {
  const root = document.documentElement;
  root.setAttribute("data-theme", resolveTheme(readPreference(), readSystemDark()));
  root.setAttribute("data-palette", readPalette());
}

function notify() {
  apply();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = () => {
    apply();
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === PALETTE_STORAGE_KEY) {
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
    writeStorage(THEME_STORAGE_KEY, next === "system" ? null : next);
    notify();
  }, []);

  return { preference, resolvedTheme: resolveTheme(preference, systemDark), setPreference };
}

/** Colour palette, persisted and applied to <html data-palette>. */
export function usePalette() {
  const palette = useSyncExternalStore(subscribe, readPalette);

  const setPalette = useCallback((next: Palette) => {
    writeStorage(PALETTE_STORAGE_KEY, next === defaultPalette ? null : next);
    notify();
  }, []);

  return { palette, setPalette };
}
