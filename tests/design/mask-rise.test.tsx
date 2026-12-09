// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MaskRise } from "@/shared/ui/MaskRise";

const units = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>("[data-unit]"));

describe("MaskRise", () => {
  it("gives screen readers the whole headline once", () => {
    const { container } = render(<MaskRise as="h1" text="Signalez un problème." />);
    expect(screen.getByRole("heading", { level: 1, name: "Signalez un problème." })).toBeTruthy();
    expect(container.querySelector("h1 > span")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("splits Latin text into letters and staggers them 25 ms apart after the delay", () => {
    const { container } = render(<MaskRise text="Un été" delay={350} />);
    const letters = units(container);
    expect(letters.map((unit) => unit.textContent)).toEqual(["U", "n", "é", "t", "é"]);
    expect(letters.map((unit) => unit.style.getPropertyValue("--rise-delay"))).toEqual(["350ms", "375ms", "400ms", "425ms", "450ms"]);
  });

  it("keeps Arabic words whole so the letters stay joined", () => {
    const { container } = render(<MaskRise text="بلّغ على مشكل" />);
    expect(units(container).map((unit) => unit.textContent)).toEqual(["بلّغ", "على", "مشكل"]);
    expect(units(container).map((unit) => unit.style.getPropertyValue("--rise-delay"))).toEqual(["0ms", "120ms", "240ms"]);
  });

  it("shows the final state without motion when reduced motion is requested", () => {
    const css = readFileSync(join(process.cwd(), "src/styles/app.css"), "utf8");
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.mask-rise-unit\s*\{\s*animation: none;/);
  });
});
