/** Error codes raised by database functions and triggers (see supabase/migrations). */
const serverCodes = [
  "rate_limited",
  "location_out_of_bounds",
  "neighborhood_mismatch",
  "city_invalid",
  "invalid_transition",
  "rejection_reason_required",
  "forbidden",
  "report_locked",
  "too_many_images",
  "report_not_found",
  "last_admin",
  "department_required",
  "department_invalid",
  "department_in_use",
  "invalid_labels",
  "invalid_icon",
  "invalid_id",
  "invalid_selection",
  "profile_not_found",
] as const;

export type ServerErrorCode = (typeof serverCodes)[number];

/** Returns the i18n key for an error coming back from Supabase. */
export function errorMessageKey(error: unknown): `errors.server.${ServerErrorCode}` | "errors.network" | "errors.generic" {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String(error.message) : "";
  const code = serverCodes.find((candidate) => message.includes(candidate));
  if (code) return `errors.server.${code}`;
  if (/fetch|network|Failed to load/i.test(message)) return "errors.network";
  return "errors.generic";
}
