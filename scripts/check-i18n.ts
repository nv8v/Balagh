/**
 * Fails (exit code 1) when the locale files drift apart or the code references
 * a missing key. Runs before every build (`prebuild`) and in the test suite.
 */
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

type Tree = { [key: string]: string | Tree };

const root = process.cwd();
const localesDir = join(root, "src/i18n/locales");
export const localeCodes = ["fr", "ar", "ary", "zgh", "en", "es", "de"] as const;
const reference = "fr";

export function flatten(tree: Tree, prefix = ""): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === "string" ? [[`${prefix}${key}`, value]] : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
}

export function loadCatalogues(): Record<string, Record<string, string>> {
  return Object.fromEntries(
    localeCodes.map((code) => [code, flatten(JSON.parse(readFileSync(join(localesDir, `${code}.json`), "utf8")) as Tree)]),
  );
}

function argumentNames(elements: MessageFormatElement[], names = new Set<string>()): Set<string> {
  for (const element of elements) {
    if (element.type === TYPE.argument || element.type === TYPE.number || element.type === TYPE.date) names.add(element.value);
    if (element.type === TYPE.plural || element.type === TYPE.select) {
      names.add(element.value);
      Object.values(element.options).forEach((option) => argumentNames(option.value, names));
    }
  }
  return names;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "locales" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts") ? [path] : [];
  });
}

/** Keys referenced in source: literal "namespace.key" strings plus `prefix.${…}` template families. */
export function referencedKeys(namespaces: readonly string[]) {
  const literal = new Set<string>();
  const families = new Set<string>();
  const ns = namespaces.join("|");
  for (const file of sourceFiles(join(root, "src"))) {
    const content = readFileSync(file, "utf8");
    for (const match of content.matchAll(new RegExp(`["'\`]((?:${ns})\\.[A-Za-z0-9_.]+)["'\`]`, "g"))) literal.add(match[1]!);
    for (const match of content.matchAll(new RegExp(`\`((?:${ns})\\.[A-Za-z0-9_.]*)\\$\\{`, "g"))) families.add(match[1]!);
  }
  return { literal, families };
}

export function checkI18n(): string[] {
  const problems: string[] = [];
  const catalogues = loadCatalogues();
  const base = catalogues[reference]!;
  const baseKeys = Object.keys(base).sort();

  for (const code of localeCodes) {
    const catalogue = catalogues[code]!;
    for (const key of baseKeys) if (!(key in catalogue)) problems.push(`[${code}] missing key: ${key}`);
    for (const key of Object.keys(catalogue)) if (!(key in base)) problems.push(`[${code}] extra key not in ${reference}: ${key}`);
    for (const [key, value] of Object.entries(catalogue)) {
      if (!value.trim()) problems.push(`[${code}] empty message: ${key}`);
      try {
        const expected = argumentNames(parse(base[key] ?? ""));
        const actual = argumentNames(parse(value));
        if ([...expected].sort().join() !== [...actual].sort().join()) {
          problems.push(`[${code}] placeholders differ for ${key}: {${[...actual].join(", ")}} vs {${[...expected].join(", ")}}`);
        }
      } catch (error) {
        problems.push(`[${code}] invalid ICU syntax in ${key}: ${(error as Error).message}`);
      }
    }
  }

  const namespaces = [...new Set(baseKeys.map((key) => key.split(".")[0]!))];
  const { literal, families } = referencedKeys(namespaces);
  for (const key of literal) {
    const isPrefix = baseKeys.some((candidate) => candidate.startsWith(`${key}.`));
    if (!(key in base) && !isPrefix) problems.push(`[source] unknown key: ${key}`);
  }
  for (const family of families) {
    if (!baseKeys.some((candidate) => candidate.startsWith(family))) problems.push(`[source] no keys for template family: ${family}\${…}`);
  }
  return problems;
}

const invokedDirectly = process.argv[1] && relative(root, process.argv[1]).replace(/\\/g, "/").endsWith("scripts/check-i18n.ts");
if (invokedDirectly) {
  const problems = checkI18n();
  if (problems.length) {
    console.error(`i18n check failed with ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`i18n check passed: ${Object.keys(loadCatalogues()[reference]!).length} keys × ${localeCodes.length} languages.`);
}
