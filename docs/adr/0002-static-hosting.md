# ADR 0002: Static single-page app on GitHub Pages

- Status: Accepted (records the existing design)
- Date: 2026-12-09

## Context

The front end is a Vite build of a React app with no server rendering. All data comes from Supabase.
The project lives on GitHub and has no budget for servers.

## Decision

- Publish `dist/` to **GitHub Pages** from `deploy.yml`, only from `main`, after verify and the
  secrets scan.
- The SPA fallback is `404.html` (a copy of `index.html`).
- GitHub Pages cannot set response headers, so the **Content-Security-Policy is a `<meta>` tag** written
  at build time (`vite.config.ts`, `scripts/security-headers.ts`). `public/_headers` and `vercel.json`
  carry the same policy plus the headers a meta tag cannot set (`frame-ancestors`, HSTS…) for hosts that
  support them.
- Pull-request previews are built against staging and published as artifacts, optionally on Vercel
  (`preview.yml`); production hosting does not change.

## Consequences

- No server to operate; rollbacks are a re-run of an older deploy.
- Headers such as `frame-ancestors` and HSTS are not enforced on Pages. If the owner moves to a host
  with header support (Cloudflare Pages, Vercel), those files already exist; the Sentry origin must be
  added to their `connect-src` by hand.
- Page titles and `hreflang` are set on the client; crawlers that do not run JavaScript see the default
  title. `public/sitemap.xml` lists every public page.
