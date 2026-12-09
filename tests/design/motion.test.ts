import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/styles/app.css"), "utf8");

function reducedMotionBlock(): string {
  const start = css.indexOf("@media (prefers-reduced-motion: reduce) {\n    *,");
  if (start === -1) throw new Error("Global reduced-motion rule not found");
  return css.slice(start, css.indexOf("}\n  }", start));
}

describe("motion", () => {
  it("drops animation and transition delays under reduced motion so delayed entrances never hide content", () => {
    const block = reducedMotionBlock();
    expect(block).toContain("animation-delay: 0ms !important");
    expect(block).toContain("transition-delay: 0ms !important");
  });
});
