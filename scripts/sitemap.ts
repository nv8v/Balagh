/**
 * Builds public/sitemap.xml: every public page in every language (`?lang=`), with
 * hreflang alternates so search engines show each person the page in their language.
 * Run `npm run sitemap` after adding a public route; the test suite fails while
 * the committed file is out of date.
 */
import { writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { LANGUAGE_QUERY_PARAM, hreflangOf, languages } from "../src/i18n/languages.ts";

/** The deployed address (also `site_url` in supabase/config.toml and the canonical link in index.html). */
export const siteOrigin = "https://nv8v.github.io/Balagh/";

export interface SitemapRoute {
  /** Router path without the leading slash; "" is the landing page. */
  path: string;
  changefreq: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}

/** Pages anyone can open without signing in. Private areas stay out (see robots.txt). */
export const publicRoutes: readonly SitemapRoute[] = [
  { path: "", changefreq: "weekly", priority: 1 },
  { path: "map", changefreq: "daily", priority: 0.8 },
  { path: "faq", changefreq: "monthly", priority: 0.6 },
  { path: "contact", changefreq: "yearly", priority: 0.4 },
  { path: "privacy", changefreq: "yearly", priority: 0.3 },
  { path: "terms", changefreq: "yearly", priority: 0.3 },
];

function pageUrl(path: string, hreflang?: string): string {
  const url = new URL(path, siteOrigin);
  if (hreflang) url.searchParams.set(LANGUAGE_QUERY_PARAM, hreflang);
  return url.href;
}

export function buildSitemap(routes: readonly SitemapRoute[] = publicRoutes): string {
  const entries = routes.flatMap((route) => {
    const alternates = [
      ...languages.map((language) => {
        const hreflang = hreflangOf(language.code);
        return `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${pageUrl(route.path, hreflang)}" />`;
      }),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(route.path)}" />`,
    ].join("\n");
    const locs = [pageUrl(route.path), ...languages.map((language) => pageUrl(route.path, hreflangOf(language.code)))];
    return locs.map(
      (loc) =>
        `  <url>\n    <loc>${loc}</loc>\n${alternates}\n    <changefreq>${route.changefreq}</changefreq>\n    <priority>${route.priority.toFixed(1)}</priority>\n  </url>`,
    );
  });
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
    ...entries,
    `</urlset>`,
    ``,
  ].join("\n");
}

export const sitemapFile = join(process.cwd(), "public/sitemap.xml");

const invokedDirectly = process.argv[1] && relative(process.cwd(), process.argv[1]).replace(/\\/g, "/").endsWith("scripts/sitemap.ts");
if (invokedDirectly) {
  writeFileSync(sitemapFile, buildSitemap());
  console.log(`sitemap written: ${publicRoutes.length} pages × ${languages.length + 1} addresses.`);
}
