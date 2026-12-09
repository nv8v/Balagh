import { describe, expect, it } from "vitest";
import { safeRedirect } from "@/features/auth/safeRedirect";

describe("post sign-in redirect", () => {
  it("keeps paths on this site, with their query and hash", () => {
    expect(safeRedirect("/my-reports")).toBe("/my-reports");
    expect(safeRedirect("/admin/reports?status=submitted#top")).toBe("/admin/reports?status=submitted#top");
    expect(safeRedirect("/report")).toBe("/report");
  });

  it.each([
    "//evil.com",
    "//evil.com/my-reports",
    "/\\evil.com",
    "/\\/evil.com",
    "\\\\evil.com",
    "https://evil.com",
    "http://evil.com/my-reports",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "evil.com",
    "/\tevil.com",
    "/%0a//evil.com".replace("%0a", "\n"),
    "",
  ])("refuses %j", (target) => {
    expect(safeRedirect(target)).toBe("/my-reports");
  });

  it("refuses anything that is not a string", () => {
    expect(safeRedirect(undefined)).toBe("/my-reports");
    expect(safeRedirect(null)).toBe("/my-reports");
    expect(safeRedirect({ pathname: "//evil.com" })).toBe("/my-reports");
    expect(safeRedirect(["/admin"])).toBe("/my-reports");
  });

  it("uses the given fallback", () => {
    expect(safeRedirect("//evil.com", "/")).toBe("/");
  });
});
