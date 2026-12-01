import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function files(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return files(path, pattern);
    return pattern.test(entry) && !entry.endsWith(".test.ts") ? [path] : [];
  });
}

function stripComments(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

const sources = files(join(root, "src"), /\.(ts|tsx)$/).map((path) => ({
  path: relative(root, path),
  content: stripComments(readFileSync(path, "utf8")),
}));
const components = sources.filter((file) => file.path.endsWith(".tsx"));

function findings(list: typeof sources, pattern: RegExp) {
  return list.flatMap(({ path, content }) => [...content.matchAll(pattern)].map((m) => `${path}: ${m[0]}`));
}

describe("design guardrails", () => {
  it("components contain no hard-coded colours", () => {
    expect(findings(sources, /#[0-9a-fA-F]{3,8}\b(?![\w-])/g)).toEqual([]);
    expect(findings(sources, /\b(?:rgb|rgba|hsl|hsla|oklch)\(/g)).toEqual([]);
  });

  it("components do not use Tailwind's default palette", () => {
    const palette =
      /\b(?:bg|text|border|ring|fill|stroke|outline|divide|accent|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/g;
    expect(findings(components, palette)).toEqual([]);
  });

  it("layouts use logical properties so RTL mirrors correctly", () => {
    const physical =
      /(?<![\w-])(?:-?m[lr]|p[lr]|left|right|border-[lr]|rounded-[lr]|rounded-[tb][lr]|scroll-[mp][lr])-[\w[\]./]+|(?<![\w-])(?:text|float|clear)-(?:left|right)\b/g;
    expect(findings(components, physical)).toEqual([]);
  });

  it("user-facing text comes from the translation catalogues", () => {
    const jsxText = /(?<!=)>\s*([A-Za-z\u0600-\u06FF][^<>{}=;()"]*[A-Za-z\u0600-\u06FF.!?])\s*</g;
    const allowed = new Set(["404"]);
    const hits = findings(components, jsxText).filter((hit) => !allowed.has(hit.split(": ")[1]!.slice(1, -1).trim()));
    expect(hits).toEqual([]);
  });

  it("directional icons are mirrored in right-to-left layouts", () => {
    const unmirrored = components.flatMap(({ path, content }) =>
      [...content.matchAll(/<(ArrowLeft|ArrowRight|ChevronLeft|ChevronRight|Send|LogIn|LogOut)\b[^>]*>/g)]
        .filter((m) => !m[0].includes("rtl:-scale-x-100"))
        .map((m) => `${path}: ${m[1]}`),
    );
    expect(unmirrored).toEqual([]);
  });
});

describe("security guardrails", () => {
  it("never references a service-role key in frontend code or env templates", () => {
    const env = readFileSync(join(root, ".env.example"), "utf8");
    expect(env).not.toMatch(/^VITE_\w*SERVICE/im);
    expect(findings(sources, /service_role_key|SUPABASE_SERVICE_ROLE|VITE_\w*SERVICE/gi)).toEqual([]);
  });

  it("reads Supabase credentials only from environment variables", () => {
    expect(findings(sources, /https:\/\/[a-z0-9]{20}\.supabase\.co/g)).toEqual([]);
    expect(findings(sources, /eyJ[A-Za-z0-9_-]{20,}/g)).toEqual([]);
  });
});
