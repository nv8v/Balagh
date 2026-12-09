import { describe, expect, it } from "vitest";
import { decoyReference, detectFormTrap, minFillMs } from "@/domain/form-traps";
import { referenceSearchTerm } from "@/domain/search";

describe("form traps", () => {
  it("flags a filled honeypot whatever the timing", () => {
    expect(detectFormTrap({ honeypot: "https://spam.example", elapsedMs: 60_000 })).toBe("hp");
    expect(detectFormTrap({ honeypot: "x", elapsedMs: 10, minFillMs: minFillMs.signUp })).toBe("hp");
  });

  it("flags forms sent faster than a person can, only when a minimum applies", () => {
    expect(detectFormTrap({ honeypot: "", elapsedMs: 300, minFillMs: minFillMs.report })).toBe("tf");
    expect(detectFormTrap({ honeypot: "", elapsedMs: 300 })).toBeNull();
    expect(detectFormTrap({ honeypot: "", elapsedMs: minFillMs.report + 1, minFillMs: minFillMs.report })).toBeNull();
    expect(detectFormTrap({ honeypot: "   ", elapsedMs: 9000, minFillMs: minFillMs.signUp })).toBeNull();
    expect(detectFormTrap({ honeypot: undefined, elapsedMs: 9000 })).toBeNull();
  });

  it("produces references indistinguishable from real ones", () => {
    expect(decoyReference("CAS")).toMatch(/^[A-Z]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    expect(decoyReference("CAS", () => 0.999999)).toBe("CAS-ZZZZZZ");
  });
});

describe("admin reference search", () => {
  it("keeps only characters a reference can contain", () => {
    expect(referenceSearchTerm("cas-7k2")).toBe("CAS-7K2");
    expect(referenceSearchTerm("%")).toBe("");
    expect(referenceSearchTerm("a_b%c\\d")).toBe("ABCD");
    expect(referenceSearchTerm("CAS-ABC),status.eq.resolved")).toBe("CAS-ABCSTA");
    expect(referenceSearchTerm("' or 1=1 --")).toBe("OR11--");
    expect(referenceSearchTerm(undefined)).toBe("");
  });
});
