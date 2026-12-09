import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { languageFromQuery, languages } from "@/i18n/languages";
import { buildSitemap, publicRoutes, siteOrigin, sitemapFile } from "../../scripts/sitemap";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("sitemap", () => {
  it("is committed up to date (run `npm run sitemap`)", () => {
    expect(readFileSync(sitemapFile, "utf8")).toBe(buildSitemap());
  });

  it("lists only routes that exist and are not private", () => {
    const router = read("src/app/router.tsx");
    const robots = read("public/robots.txt");
    for (const { path } of publicRoutes) {
      if (!path) continue;
      expect(router, path).toContain(`path: "${path}"`);
      expect(robots, path).not.toMatch(new RegExp(`^Disallow: (/Balagh)?/${path}(/|$)`, "m"));
    }
    expect(publicRoutes.map((route) => route.path)).toEqual(expect.arrayContaining(["faq", "contact", "privacy", "terms"]));
    expect(buildSitemap()).not.toMatch(/admin|my-reports|auth\/|settings|report"/);
  });

  it("gives every page an alternate in each of the seven languages plus x-default", () => {
    const xml = buildSitemap([{ path: "faq", changefreq: "monthly", priority: 0.6 }]);
    const block = xml.split("<url>")[1]!;
    const hreflangs = [...block.matchAll(/hreflang="([^"]+)"/g)].map((match) => match[1]);
    expect(hreflangs).toEqual(["fr", "ar", "ar-MA", "zgh", "en", "es", "de", "x-default"]);
    expect(xml.match(/<url>/g)).toHaveLength(languages.length + 1);
    expect(xml).toContain(`<loc>${siteOrigin}faq?lang=ar-MA</loc>`);
  });

  it("uses the same address as the canonical link, auth settings and robots.txt", () => {
    expect(read("index.html")).toContain(`<link rel="canonical" href="${siteOrigin}" />`);
    expect(read("supabase/config.toml")).toContain(`site_url = "${siteOrigin}"`);
    expect(read("public/robots.txt")).toContain(`Sitemap: ${siteOrigin}sitemap.xml`);
  });
});

describe("?lang= links", () => {
  it("accept every locale code and hreflang, case-insensitively", () => {
    expect(languageFromQuery("?lang=ar-MA")).toBe("ary");
    expect(languageFromQuery("?lang=ary")).toBe("ary");
    expect(languageFromQuery("?lang=ZGH")).toBe("zgh");
    expect(languageFromQuery("?q=1&lang=de")).toBe("de");
    for (const { code } of languages) expect(languageFromQuery(`?lang=${code}`)).toBe(code);
  });

  it("ignore missing or unsupported values", () => {
    expect(languageFromQuery("")).toBeNull();
    expect(languageFromQuery("?lang=")).toBeNull();
    expect(languageFromQuery("?lang=it")).toBeNull();
    expect(languageFromQuery("?lang=<script>")).toBeNull();
  });
});
