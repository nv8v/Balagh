/** Payload of a Supabase access token. The signature must already have been verified (verify_jwt). */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const value: unknown = JSON.parse(atob(base64));
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * True when the person proved who they are (password, magic link, OTP, TOTP…) within `maxAgeSeconds`.
 * Supabase lists each sign-in method with its time in the `amr` claim; refreshing a session does not
 * update it, so a long-lived or stolen session cannot pass this check.
 */
export function signedInRecently(payload: Record<string, unknown> | null, nowSeconds: number, maxAgeSeconds: number): boolean {
  const amr = payload?.amr;
  if (!Array.isArray(amr)) return false;
  const latest = Math.max(
    ...amr.map((entry) => (entry && typeof entry === "object" && typeof (entry as { timestamp?: unknown }).timestamp === "number" ? (entry as { timestamp: number }).timestamp : 0)),
    0,
  );
  return latest > 0 && latest <= nowSeconds + 60 && nowSeconds - latest <= maxAgeSeconds;
}
