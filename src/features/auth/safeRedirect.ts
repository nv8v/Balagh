const PROBE_ORIGIN = "https://balagh.invalid";

/**
 * Returns `target` only when it is a path on this site; anything else (absolute URLs,
 * protocol-relative `//host`, `/\host`, control characters) falls back to `fallback`.
 */
export function safeRedirect(target: unknown, fallback = "/my-reports"): string {
  if (typeof target !== "string" || target.length > 2048) return fallback;
  if (!target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(target)) return fallback;
  try {
    const resolved = new URL(target, PROBE_ORIGIN);
    if (resolved.origin !== PROBE_ORIGIN) return fallback;
    return resolved.pathname + resolved.search + resolved.hash;
  } catch {
    return fallback;
  }
}
