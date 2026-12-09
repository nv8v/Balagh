/**
 * Signed unsubscribe links: `v1.<account id>.<HMAC-SHA256>` keyed with UNSUBSCRIBE_SECRET.
 * They never expire (an old email must still work) and carry no email address.
 * Rotating the secret invalidates every link already sent.
 */
const VERSION = "v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MIN_SECRET_LENGTH = 32;

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function signature(userId: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`balagh:unsubscribe:${VERSION}:${userId}`));
  return base64url(new Uint8Array(mac));
}

export function unsubscribeSecretUsable(secret: string | undefined): secret is string {
  return typeof secret === "string" && secret.length >= MIN_SECRET_LENGTH;
}

export async function signUnsubscribeToken(userId: string, secret: string): Promise<string> {
  const id = userId.toLowerCase();
  if (!UUID.test(id)) throw new Error("invalid_user_id");
  if (!unsubscribeSecretUsable(secret)) throw new Error("weak_secret");
  return `${VERSION}.${id}.${await signature(id, secret)}`;
}

/** The account id when the token is genuine, otherwise null. */
export async function verifyUnsubscribeToken(token: unknown, secret: string | undefined): Promise<string | null> {
  if (typeof token !== "string" || token.length > 200 || !unsubscribeSecretUsable(secret)) return null;
  const [version, id, mac, ...rest] = token.split(".");
  if (version !== VERSION || !id || !mac || rest.length || !UUID.test(id)) return null;
  const expected = await signature(id, secret);
  if (expected.length !== mac.length) return null;
  let difference = 0;
  for (let i = 0; i < expected.length; i += 1) difference |= expected.charCodeAt(i) ^ mac.charCodeAt(i);
  return difference === 0 ? id : null;
}
