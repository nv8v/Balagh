/**
 * Post-build check: the production CSS must ship the self-hosted fonts for every script the app
 * is translated into, and every font file it references must exist. Without the Tifinagh face,
 * Tamazight falls back to whatever the device has, which on most phones is empty boxes.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const assets = join(process.cwd(), "dist", "assets");

export interface FontRequirement {
  script: string;
  family: string;
  /** A code point the face must cover (checked against its unicode-range). */
  sample: number;
}

export const fontRequirements: readonly FontRequirement[] = [
  { script: "Latin", family: "IBM Plex Sans Variable", sample: 0x0065 },
  { script: "Arabic", family: "IBM Plex Sans Arabic", sample: 0x0628 },
  { script: "Tifinagh", family: "Noto Sans Tifinagh", sample: 0x2d30 },
];

/** Understands single points, ranges and the wildcard form minifiers emit (`U+??` = U+00-FF). */
export function covers(range: string, codePoint: number): boolean {
  return range.split(",").some((part) => {
    const value = part.trim().replace(/^U\+/i, "");
    const [from, to] = value.includes("?") ? [value.replace(/\?/g, "0"), value.replace(/\?/g, "F")] : [value.split("-")[0]!, value.split("-")[1] ?? value];
    return codePoint >= parseInt(from, 16) && codePoint <= parseInt(to, 16);
  });
}

export function checkFonts(css: string, assetExists: (file: string) => boolean): string[] {
  const problems: string[] = [];
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => match[1]!);
  for (const requirement of fontRequirements) {
    const face = faces.find((body) => {
      const family = /font-family:\s*["']?([^;"']+)/.exec(body)?.[1]?.trim();
      const range = /unicode-range:\s*([^;]+)/.exec(body)?.[1] ?? "U+0-10FFFF";
      return family === requirement.family && covers(range, requirement.sample);
    });
    if (!face) {
      problems.push(`${requirement.script}: no @font-face for "${requirement.family}" covers U+${requirement.sample.toString(16).toUpperCase()}`);
      continue;
    }
    const files = [...face.matchAll(/url\(["']?([^)"']+)["']?\)/g)].map((match) => match[1]!.split("/").pop()!);
    if (!files.some((file) => file.endsWith(".woff2"))) problems.push(`${requirement.script}: no woff2 source`);
    for (const file of files) if (!assetExists(file)) problems.push(`${requirement.script}: missing asset ${file}`);
  }
  return problems;
}

const invokedDirectly = process.argv[1] && relative(process.cwd(), process.argv[1]).replace(/\\/g, "/").endsWith("scripts/check-fonts.ts");

if (invokedDirectly) {
  if (!existsSync(assets)) {
    console.error("check-fonts: run `vite build` first (dist/assets is missing).");
    process.exit(1);
  }
  const files = readdirSync(assets);
  const css = files.filter((file) => file.endsWith(".css")).map((file) => readFileSync(join(assets, file), "utf8")).join("\n");
  const problems = checkFonts(css, (file) => files.includes(file));
  if (problems.length > 0) {
    console.error(`check-fonts failed:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`check-fonts passed: ${fontRequirements.map((requirement) => requirement.script).join(", ")} faces are bundled.`);
}
