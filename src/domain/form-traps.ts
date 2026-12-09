/**
 * Bot traps for public forms. A hidden field that people never see, and a minimum time
 * between the form appearing and being sent. Detection only: the server-side rules
 * (RLS, rate limits, captcha) stay the real protection.
 */
export const HONEYPOT_FIELD = "website_url";

/** "hp": the hidden field was filled. "tf": the form was sent faster than a person can. */
export type TrapSignal = "hp" | "tf";

export const minFillMs = {
  signUp: 2000,
  report: 5000,
} as const;

export function detectFormTrap(input: { honeypot: unknown; elapsedMs: number; minFillMs?: number }): TrapSignal | null {
  if (typeof input.honeypot === "string" && input.honeypot.trim() !== "") return "hp";
  if (input.minFillMs !== undefined && input.elapsedMs >= 0 && input.elapsedMs < input.minFillMs) return "tf";
  return null;
}

/** Looks like a real reference, so a bot cannot tell a dropped submission from a saved one. */
export function decoyReference(cityCode: string, random: () => number = Math.random): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) suffix += alphabet[Math.floor(random() * alphabet.length) % alphabet.length];
  return `${cityCode}-${suffix}`;
}
