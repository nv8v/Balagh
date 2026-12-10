import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkBudget, initialAssets, type Budget } from "../../scripts/check-bundle-budget";

const budget = JSON.parse(readFileSync(join(process.cwd(), "perf-budget.json"), "utf8")) as Budget;
const html = `<script type="module" src="/assets/index-a.js"></script><link rel="modulepreload" href="/assets/react-b.js"><link rel="stylesheet" href="/assets/index-c.css">`;

describe("bundle budget", () => {
  it("counts only what index.html loads up front", () => {
    expect(initialAssets(html)).toEqual(["index-a.js", "react-b.js", "index-c.css"]);
    const sizes = new Map([
      ["index-a.js", 70_000],
      ["react-b.js", 70_000],
      ["index-c.css", 10_000],
      ["map-Dk3x9QaZ.js", 60_000],
      ["ar-e.js", 13_000],
    ]);
    expect(checkBudget(html, sizes, budget)).toEqual([]);
  });

  it("fails on a heavier first load, an oversized chunk or catalogue", () => {
    const sizes = new Map([
      ["index-a.js", 200_000],
      ["react-b.js", 60_000],
      ["index-c.css", 10_000],
      ["admin-d.js", 90_000],
      ["zgh-e.js", 20_000],
    ]);
    expect(checkBudget(html, sizes, budget)).toEqual([
      "initial JavaScript 260.0 kB > 240.0 kB",
      "index-a.js 200.0 kB > 75.0 kB",
      "admin-d.js 90.0 kB > 75.0 kB",
      "zgh-e.js 20.0 kB > 16.0 kB",
    ]);
  });

  it("gives only the map engine chunk and its worker the documented exception", () => {
    const sizes = new Map([
      ["index-a.js", 70_000],
      ["map-Dk3x9QaZ.js", 300_000],
      ["maplibre-gl-worker-f.mjs", 150_000],
      ["admin-g.js", 300_000],
      ["other-h.mjs", 150_000],
    ]);
    expect(checkBudget(html, sizes, budget)).toEqual(["admin-g.js 300.0 kB > 75.0 kB", "other-h.mjs 150.0 kB > 75.0 kB"]);
    expect(checkBudget(html, new Map([["map-Dk3x9QaZ.js", 330_000]]), budget)).toEqual(["map-Dk3x9QaZ.js 330.0 kB > 320.0 kB"]);
  });

  it("fails when the map engine is loaded before a map page asks for it", () => {
    const eager = `${html}<link rel="modulepreload" href="/assets/map-Dk3x9QaZ.js">`;
    expect(checkBudget(eager, new Map([["map-Dk3x9QaZ.js", 1_000]]), budget)).toEqual(["map-Dk3x9QaZ.js (map engine) is loaded up front"]);
  });

  it("keeps the map and the non-French catalogues out of the first load", () => {
    const config = readFileSync(join(process.cwd(), "vite.config.ts"), "utf8");
    const i18n = readFileSync(join(process.cwd(), "src/i18n/index.ts"), "utf8");
    expect(config).toMatch(/name: "react"[^}]*priority: 30/);
    expect(i18n).not.toMatch(/^import \w+ from "\.\/locales\/(?!fr)/m);
  });
});
