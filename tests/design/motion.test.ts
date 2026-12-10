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

describe("menus", () => {
  it("grow from the corner nearest their trigger, mirrored in RTL", () => {
    const utility = css.slice(css.indexOf("@utility animate-menu-in"), css.indexOf("@utility animate-fade-rise"));
    expect(utility).toContain("transform-origin: top right");
    expect(utility).toMatch(/\[dir="rtl"\][^{]*\{\s*transform-origin: top left/);
    expect(utility).toMatch(/menu-in 180ms/);
  });
});

describe("loading", () => {
  it("waits 300 ms before showing a spinner", () => {
    expect(css).toMatch(/@utility animate-spinner-in \{\s*animation: fade-in 200ms ease-out 300ms both;/);
  });

  it("drops the skeleton shimmer under reduced motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.skeleton\s*\{\s*animation: none;\s*background-image: none;/);
  });
});

describe("timing", () => {
  const utility = (name: string) => css.slice(css.indexOf(`@utility ${name} {`), css.indexOf("\n}\n", css.indexOf(`@utility ${name} {`)));

  it("keeps button hover feedback at 150 ms and presses down on click", () => {
    expect(utility("lift")).toMatch(/transform 150ms/);
    expect(utility("lift")).toMatch(/&:active:not\(:disabled\) \{\s*transform: scale\(0\.97\);/);
  });

  it("keeps routine entrances under 300 ms", () => {
    expect(utility("animate-fade-rise")).toMatch(/fade-rise 280ms/);
  });

  it("fills the gap under a lifted card so the hover cannot flicker", () => {
    expect(utility("lift-card")).toMatch(/&:hover::after \{[^}]*top: 100%;/);
  });
});
