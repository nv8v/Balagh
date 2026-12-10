/**
 * Post-build check: gzip sizes of the production bundle stay within perf-budget.json.
 * Citizens mostly report from phones on mobile data, so the first load is what matters.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

export interface Budget {
  initialJs: number;
  initialCss: number;
  anyChunk: number;
  catalogue: number;
  mapChunk: number;
  mapWorker: number;
}

const catalogueChunk = /^(ar|ary|zgh|en|es|de)-[\w-]+\.js$/;
const mapChunk = /^map-[\w-]{8}\.js$/;
const mapWorker = /^maplibre-gl-worker-[\w-]+\.mjs$/;

function chunkLimit(file: string, budget: Budget): number {
  if (catalogueChunk.test(file)) return budget.catalogue;
  if (mapChunk.test(file)) return budget.mapChunk;
  if (mapWorker.test(file)) return budget.mapWorker;
  return budget.anyChunk;
}

/** Files index.html loads up front: the entry script, module preloads and stylesheets. */
export function initialAssets(html: string): string[] {
  return [...html.matchAll(/(?:src|href)="[^"]*\/assets\/([^"]+\.(?:js|css))"/g)].map((match) => match[1]!);
}

export function checkBudget(html: string, sizes: ReadonlyMap<string, number>, budget: Budget): string[] {
  const problems: string[] = [];
  const initial = initialAssets(html);
  const sum = (files: string[]) => files.reduce((total, file) => total + (sizes.get(file) ?? 0), 0);
  const initialJs = sum(initial.filter((file) => file.endsWith(".js")));
  const initialCss = sum(initial.filter((file) => file.endsWith(".css")));
  const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`;
  if (initialJs > budget.initialJs) problems.push(`initial JavaScript ${kb(initialJs)} > ${kb(budget.initialJs)}`);
  if (initialCss > budget.initialCss) problems.push(`initial CSS ${kb(initialCss)} > ${kb(budget.initialCss)}`);
  for (const file of initial.filter((name) => mapChunk.test(name) || mapWorker.test(name))) problems.push(`${file} (map engine) is loaded up front`);
  for (const [file, size] of sizes) {
    if (!/\.m?js$/.test(file)) continue;
    const limit = chunkLimit(file, budget);
    if (size > limit) problems.push(`${file} ${kb(size)} > ${kb(limit)}`);
  }
  return problems;
}

const invokedDirectly = process.argv[1] && relative(process.cwd(), process.argv[1]).replace(/\\/g, "/").endsWith("scripts/check-bundle-budget.ts");

if (invokedDirectly) {
  const dist = join(process.cwd(), "dist");
  if (!existsSync(join(dist, "index.html"))) {
    console.error("check-bundle-budget: run `vite build` first.");
    process.exit(1);
  }
  const budget = JSON.parse(readFileSync(join(process.cwd(), "perf-budget.json"), "utf8")) as Budget;
  const assets = join(dist, "assets");
  const sizes = new Map(
    readdirSync(assets)
      .filter((file) => /\.(m?js|css)$/.test(file))
      .map((file) => [file, gzipSync(readFileSync(join(assets, file)), { level: 9 }).length] as const),
  );
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const problems = checkBudget(html, sizes, budget);
  if (problems.length > 0) {
    console.error(`check-bundle-budget failed (gzip):\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  const initial = initialAssets(html).filter((file) => file.endsWith(".js"));
  const total = initial.reduce((sum, file) => sum + (sizes.get(file) ?? 0), 0);
  console.log(`check-bundle-budget passed: initial JavaScript ${(total / 1000).toFixed(1)} kB gzip of ${(budget.initialJs / 1000).toFixed(0)} kB.`);
}
