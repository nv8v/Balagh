/** Route the password recovery email links to. Must be listed in Supabase Auth → URL Configuration → Redirect URLs. */
export const RESET_PASSWORD_PATH = "/auth/reset-password";

export type RecoveryLinkProblem = "expired" | "invalid";

/**
 * Reads what Supabase left in the URL after following a recovery link. An error (in the query or the
 * fragment) means the link was rejected; a `code` still present once auth has initialised means the
 * PKCE exchange did not happen, typically because the link was opened in another browser or reused.
 */
export function recoveryLinkProblem(location: { search: string; hash: string }): RecoveryLinkProblem | null {
  const params = new URLSearchParams(location.search);
  for (const [key, value] of new URLSearchParams(location.hash.replace(/^#/, ""))) params.append(key, value);
  if (params.get("error_code") === "otp_expired") return "expired";
  if (params.has("error") || params.has("error_code") || params.has("error_description")) return "invalid";
  if (params.has("code")) return "invalid";
  return null;
}

type AuthErrorLike = { status?: number; code?: string; message?: string };

export type PasswordUpdateErrorKey =
  | "auth.resetSamePassword"
  | "auth.resetWeakPassword"
  | "auth.resetSessionExpired"
  | "auth.errorEmailRateLimit"
  | "auth.resetFailed";

export function passwordUpdateErrorKey(error: unknown): PasswordUpdateErrorKey {
  const { status, code, message = "" } = (error ?? {}) as AuthErrorLike;
  if (code === "same_password" || /different from the old password/i.test(message)) return "auth.resetSamePassword";
  if (code === "weak_password") return "auth.resetWeakPassword";
  if (status === 429 || code === "over_request_rate_limit") return "auth.errorEmailRateLimit";
  if (code === "reauthentication_needed" || code === "session_not_found" || code === "session_expired" || status === 401 || status === 403) {
    return "auth.resetSessionExpired";
  }
  return "auth.resetFailed";
}
