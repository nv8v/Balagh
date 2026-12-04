import { useEffect } from "react";
import { usePalette, useTheme } from "@/theme/theme";
import { logoSvgDocument } from "./logoGeometry";

/** Browsers render favicons without page CSS, so the themed mark is rebuilt from computed colours. */
export function useThemedFavicon() {
  const { resolvedTheme } = useTheme();
  const { palette } = usePalette();

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    const styles = getComputedStyle(document.documentElement);
    const dark = styles.getPropertyValue("--color-primary").trim();
    const mid = styles.getPropertyValue("--color-secondary").trim();
    if (!dark || !mid) return;
    link.href = `data:image/svg+xml,${encodeURIComponent(logoSvgDocument({ dark, mid }))}`;
  }, [resolvedTheme, palette]);
}
