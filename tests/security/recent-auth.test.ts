import { describe, expect, it } from "vitest";
import { decodeJwtPayload, signedInRecently } from "../../supabase/functions/_shared/recent-auth";

const now = 1_800_000_000;
const token = (payload: unknown) => `header.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.signature`;

describe("account deletion re-authentication", () => {
  it("reads the payload of a base64url token", () => {
    expect(decodeJwtPayload(token({ sub: "u1", amr: [{ method: "password", timestamp: now }] }))).toEqual({
      sub: "u1",
      amr: [{ method: "password", timestamp: now }],
    });
    expect(decodeJwtPayload("not-a-token")).toBeNull();
    expect(decodeJwtPayload("a.%%%.c")).toBeNull();
  });

  it("accepts a sign-in from the last 15 minutes, whatever the method", () => {
    expect(signedInRecently({ amr: [{ method: "otp", timestamp: now - 60 }] }, now, 900)).toBe(true);
    expect(signedInRecently({ amr: [{ method: "password", timestamp: now - 7200 }, { method: "totp", timestamp: now - 300 }] }, now, 900)).toBe(true);
  });

  it("refuses old, missing or future-dated sign-ins", () => {
    expect(signedInRecently({ amr: [{ method: "password", timestamp: now - 901 }] }, now, 900)).toBe(false);
    expect(signedInRecently({ amr: [] }, now, 900)).toBe(false);
    expect(signedInRecently({ amr: [{ method: "password" }] }, now, 900)).toBe(false);
    expect(signedInRecently({}, now, 900)).toBe(false);
    expect(signedInRecently(null, now, 900)).toBe(false);
    expect(signedInRecently({ amr: [{ method: "password", timestamp: now + 3600 }] }, now, 900)).toBe(false);
  });
});
