import { describe, expect, it } from "vitest";
import { isPrivilegedKey, readSupabaseConfig } from "@/config/env";
import { errorMessageKey } from "@/domain/errors";
import { fitWithin, validatePhotoFile } from "@/domain/images";
import { limits } from "@/domain/limits";
import { createReportSchema, rejectionSchema } from "@/domain/report-schema";
import { canTransition, isTerminal, reportStatuses, statusTransitions } from "@/domain/status";
import { migrationsSql } from "../support/sql";

const sql = migrationsSql();
const bounds = { min_lat: 33.45, min_lng: -7.76, max_lat: 33.67, max_lng: -7.4 };

describe("status lifecycle", () => {
  it("matches the transitions seeded in the database", () => {
    const block = sql.slice(sql.indexOf("insert into public.report_status_transitions"), sql.indexOf("on conflict do nothing"));
    const pairs = [...block.matchAll(/\('(\w+)', '(\w+)'\)/g)].map((m) => `${m[1]}->${m[2]}`).sort();
    const client = reportStatuses.flatMap((from) => statusTransitions[from].map((to) => `${from}->${to}`)).sort();
    expect(client).toEqual(pairs);
  });

  it("follows submitted → under review → accepted → in progress → resolved", () => {
    expect(canTransition("submitted", "under_review")).toBe(true);
    expect(canTransition("under_review", "accepted")).toBe(true);
    expect(canTransition("accepted", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "resolved")).toBe(true);
    expect(canTransition("submitted", "resolved")).toBe(false);
    expect(canTransition("in_progress", "submitted")).toBe(false);
  });

  it("allows rejection only from submitted and under review, and makes it terminal", () => {
    const rejectable = reportStatuses.filter((status) => canTransition(status, "rejected"));
    expect(rejectable).toEqual(["submitted", "under_review"]);
    expect(isTerminal("rejected")).toBe(true);
    expect(isTerminal("resolved")).toBe(true);
  });
});

describe("limits mirror database constraints", () => {
  it.each([
    ["description", `char_length(btrim(description)) between ${limits.descriptionMin} and ${limits.descriptionMax}`],
    ["address", `char_length(address) <= ${limits.addressMax}`],
    ["rejection reason", `char_length(btrim(rejection_reason)) between ${limits.rejectionReasonMin} and ${limits.rejectionReasonMax}`],
    ["note", `char_length(btrim(note)) between 1 and ${limits.noteMax}`],
    ["display name", `char_length(display_name) <= ${limits.displayNameMax}`],
    ["stored photo size", `size_bytes between 1 and ${limits.photoStoredMaxBytes}`],
    ["photos per report", `position between 0 and ${limits.photosMax - 1}`],
    ["photos trigger", `>= ${limits.photosMax} then`],
  ])("%s", (_name, fragment) => {
    expect(sql).toContain(fragment);
  });
});

describe("report form validation", () => {
  const schema = createReportSchema(bounds);
  const valid = {
    categoryId: "roads",
    description: "Deep pothole in front of the school",
    arrondissementId: "casablanca.maarif",
    neighborhoodId: "",
    address: "",
    location: { lat: 33.58, lng: -7.62 },
    photoCount: 2,
  };
  const messages = (input: unknown) => {
    const result = schema.safeParse(input);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it("accepts a complete report", () => {
    expect(messages(valid)).toEqual([]);
  });

  it("returns translation keys for each problem", () => {
    expect(messages({ ...valid, categoryId: "", description: "short", arrondissementId: "", location: null })).toEqual([
      "validation.categoryRequired",
      "validation.descriptionTooShort",
      "validation.arrondissementRequired",
      "validation.locationRequired",
    ]);
  });

  it("rejects locations outside the city and too many photos", () => {
    expect(messages({ ...valid, location: { lat: 34.02, lng: -6.84 } })).toEqual(["validation.locationOutOfBounds"]);
    expect(messages({ ...valid, photoCount: limits.photosMax + 1 })).toEqual(["validation.tooManyPhotos"]);
  });

  it("requires a meaningful rejection reason", () => {
    expect(rejectionSchema.safeParse({ reason: "  no " }).success).toBe(false);
    expect(rejectionSchema.safeParse({ reason: "Duplicate report" }).success).toBe(true);
  });
});

describe("photos", () => {
  it("accepts only JPEG, PNG and WebP within the input size limit", () => {
    expect(validatePhotoFile({ type: "image/jpeg", size: 1_000_000 })).toBeNull();
    expect(validatePhotoFile({ type: "image/gif", size: 1000 })).toBe("validation.photoType");
    expect(validatePhotoFile({ type: "image/png", size: limits.photoInputMaxBytes + 1 })).toBe("validation.photoTooLarge");
  });

  it("downscales to the maximum dimension without upscaling", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe("errors and configuration", () => {
  it("maps database error codes to translation keys", () => {
    expect(errorMessageKey({ message: 'new row: rate_limited' })).toBe("errors.server.rate_limited");
    expect(errorMessageKey(new Error("Failed to fetch"))).toBe("errors.network");
    expect(errorMessageKey(new Error("boom"))).toBe("errors.generic");
  });

  it("refuses service-role and secret keys in the browser", () => {
    const encode = (payload: object) => `x.${btoa(JSON.stringify(payload))}.y`;
    expect(isPrivilegedKey(encode({ role: "service_role" }))).toBe(true);
    expect(isPrivilegedKey("sb_secret_abc")).toBe(true);
    expect(isPrivilegedKey(encode({ role: "anon" }))).toBe(false);
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: "https://x.supabase.co", VITE_SUPABASE_ANON_KEY: encode({ role: "service_role" }) })).toEqual({
      problem: "privileged_key",
    });
    expect(readSupabaseConfig({})).toEqual({ problem: "missing" });
  });
});
