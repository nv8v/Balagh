import { describe, expect, it } from "vitest";
import { cameraConstraints, cameraProblem, cameraSupportProblem, nextCameraId } from "@/domain/camera";
import { addDays, dayRangeUtc, startOfDayUtc } from "@/domain/dates";
import { evaluateFix, isValidLatLng } from "@/domain/geo";
import { newPasswordSchema } from "@/domain/report-schema";
import { passwordUpdateErrorKey, recoveryLinkProblem } from "@/features/auth/recovery";

const bounds = { min_lat: 33.45, min_lng: -7.76, max_lat: 33.67, max_lng: -7.4 };

describe("Casablanca calendar days", () => {
  it("starts a day at local midnight in UTC+1 and during the Ramadan UTC+0 period", () => {
    expect(startOfDayUtc("2026-06-01")).toBe("2026-05-31T23:00:00.000Z");
    expect(startOfDayUtc("2026-01-15")).toBe("2026-01-14T23:00:00.000Z");
    expect(startOfDayUtc("2026-03-01")).toBe("2026-03-01T00:00:00.000Z");
  });

  it("does not depend on the browser's time zone", () => {
    expect(startOfDayUtc("2026-06-01", "UTC")).toBe("2026-06-01T00:00:00.000Z");
    expect(startOfDayUtc("2026-06-01", "America/New_York")).toBe("2026-06-01T04:00:00.000Z");
  });

  it("rejects malformed and impossible days", () => {
    expect(startOfDayUtc("2026-02-30")).toBeNull();
    expect(startOfDayUtc("01/06/2026")).toBeNull();
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("uses an exclusive start of the next day as the end boundary", () => {
    expect(dayRangeUtc({ from: "2026-06-01", to: "2026-06-30" })).toEqual({
      gte: "2026-05-31T23:00:00.000Z",
      lt: "2026-06-30T23:00:00.000Z",
    });
    expect(dayRangeUtc({ to: "2026-03-21" })).toEqual({ lt: "2026-03-22T00:00:00.000Z" });
    expect(dayRangeUtc({})).toEqual({});
  });
});

describe("camera helpers", () => {
  it("requires a secure context and getUserMedia", () => {
    expect(cameraSupportProblem({ isSecureContext: false, navigator: { mediaDevices: { getUserMedia: () => {} } } })).toBe("insecure");
    expect(cameraSupportProblem({ isSecureContext: true, navigator: {} })).toBe("unsupported");
    expect(cameraSupportProblem({ isSecureContext: true, navigator: { mediaDevices: { getUserMedia: () => {} } } })).toBeNull();
  });

  it("maps getUserMedia errors to actionable problems", () => {
    expect(cameraProblem(new DOMException("", "NotAllowedError"))).toBe("denied");
    expect(cameraProblem({ name: "NotFoundError" })).toBe("notFound");
    expect(cameraProblem({ name: "NotReadableError" })).toBe("inUse");
    expect(cameraProblem(new Error("boom"))).toBe("failed");
    expect(cameraProblem(undefined)).toBe("failed");
  });

  it("prefers the rear camera and pins a device when switching", () => {
    expect(cameraConstraints()).toMatchObject({ audio: false, video: { facingMode: { ideal: "environment" } } });
    expect(cameraConstraints({ deviceId: "b" })).toMatchObject({ video: { deviceId: { exact: "b" } } });
  });

  it("cycles through cameras", () => {
    const devices = [{ deviceId: "a" }, { deviceId: "b" }];
    expect(nextCameraId(devices, "a")).toBe("b");
    expect(nextCameraId(devices, "b")).toBe("a");
    expect(nextCameraId(devices, undefined)).toBe("a");
    expect(nextCameraId([{ deviceId: "a" }], "a")).toBeNull();
  });
});

describe("GPS fixes", () => {
  const fix = (latitude: number, longitude: number, accuracy: number) => evaluateFix({ latitude, longitude, accuracy }, bounds);

  it("accepts a precise fix inside the city", () => {
    expect(fix(33.58, -7.62, 12)).toEqual({ kind: "ok", point: { lat: 33.58, lng: -7.62 }, accuracy: 12, approximate: false });
  });

  it("flags approximate fixes so the citizen checks the pin", () => {
    expect(fix(33.58, -7.62, 400)).toMatchObject({ kind: "ok", approximate: true });
  });

  it("never uses an invalid, too vague or out-of-area fix", () => {
    expect(fix(0, 0, 5)).toEqual({ kind: "invalid" });
    expect(fix(Number.NaN, -7.62, 5)).toEqual({ kind: "invalid" });
    expect(fix(33.58, -7.62, 5000)).toEqual({ kind: "imprecise", accuracy: 5000 });
    expect(fix(33.58, -7.62, Number.NaN)).toMatchObject({ kind: "imprecise" });
    expect(fix(34.02, -6.84, 10)).toEqual({ kind: "outside" });
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false);
  });
});

describe("password recovery", () => {
  it("detects expired and invalid recovery links", () => {
    expect(recoveryLinkProblem({ search: "", hash: "#error=access_denied&error_code=otp_expired" })).toBe("expired");
    expect(recoveryLinkProblem({ search: "?error=server_error", hash: "" })).toBe("invalid");
    expect(recoveryLinkProblem({ search: "?code=abc", hash: "" })).toBe("invalid");
    expect(recoveryLinkProblem({ search: "", hash: "" })).toBeNull();
  });

  it("maps Supabase update errors to messages", () => {
    expect(passwordUpdateErrorKey({ code: "same_password" })).toBe("auth.resetSamePassword");
    expect(passwordUpdateErrorKey({ code: "weak_password" })).toBe("auth.resetWeakPassword");
    expect(passwordUpdateErrorKey({ status: 429 })).toBe("auth.errorEmailRateLimit");
    expect(passwordUpdateErrorKey({ code: "session_not_found" })).toBe("auth.resetSessionExpired");
    expect(passwordUpdateErrorKey(new Error("network"))).toBe("auth.resetFailed");
  });

  it("validates the new password and its confirmation", () => {
    const issues = (password: string, confirm = password) =>
      newPasswordSchema.safeParse({ password, confirm }).error?.issues.map((issue) => issue.message) ?? [];
    expect(issues("correct horse battery 9")).toEqual([]);
    expect(issues("short1")).toContain("validation.passwordTooShort");
    expect(issues("abcdefghij1")).toEqual([]);
    expect(issues("123456789")).toContain("validation.passwordTooShort");
    expect(issues("1234567890")).toEqual(["validation.passwordLettersDigits"]);
    expect(issues("correct horse battery")).toEqual(["validation.passwordLettersDigits"]);
    expect(issues("          ")).toContain("validation.passwordBlank");
    expect(issues("é".repeat(40))).toContain("validation.passwordTooLong");
    expect(issues("correct horse battery 9", "correct horse")).toEqual(["validation.passwordMismatch"]);
  });
});
