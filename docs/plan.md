# Delivery plan: compliance, product gaps, operations

Scope: the gaps listed in the December 2026 brief. Security hardening (`docs/security/README.md`)
and the earlier product improvements are not redone.

Risk: **L** low (additive, isolated), **M** medium (touches shared flows or permissions),
**H** high (changes who can do what, or needs production access).
Approval: **Owner** means the change ships but must not be switched on, published or relied on
before the owner signs off (see `docs/owner-checklist.md`).

| # | Task | Files added or changed | Risk | Approval |
| --- | --- | --- | --- | --- |
| A1 | Privacy policy, terms, retention schedule in 7 languages (drafts) | `src/content/legal/*.ts`, `src/features/legal/*` | L | Owner + lawyer |
| A2 | Personal data inventory | `docs/data-inventory.md` | L | Owner + lawyer |
| A3 | Law 09-08 / CNDP requirements | `docs/owner-checklist.md` | L | Lawyer |
| A4 | Data export and account deletion | `supabase/migrations/20261210000100_privacy_rights.sql`, `supabase/functions/delete-account`, `src/features/settings/*`, `supabase/tests/rls.test.sql` | M | — |
| A5 | Consent notices before camera and geolocation | `PhotoPicker.tsx`, `LocationSection.tsx`, locales | M (geolocation is no longer requested automatically on first use) | — |
| A6 | Browser storage disclosure | privacy content | L | Lawyer |
| A7 | Staff public-data rules | privacy content, `docs/staff-guide.md` | L | Owner |
| B1 | `/faq` and `/settings` routes | `src/features/help/FaqPage.tsx`, `src/features/settings/SettingsPage.tsx`, router | L | — |
| B2 | Contact form through an Edge Function, rate-limited | `supabase/functions/contact`, `supabase/migrations/20261210000200_contact_requests.sql`, `ContactPage.tsx` | M | Owner (recipient address, email provider) |
| B3 | First-visit help card | `src/features/report-submit/HelpCard.tsx` | L | — |
| B4 | Sitemap and page titles | `public/sitemap.xml`, `src/app/site.ts` | L | — |
| C | Anonymous reporting decision record | `docs/adr/0005-anonymous-reporting.md` | — | **Owner must choose before any code** |
| D1–D3, D5 | Status emails, preference, per-report rate limit, footer links | `supabase/migrations/20261210000300_notifications.sql`, `supabase/functions/notify-status`, `src/features/settings/*` | M | Owner (email provider, sender domain) |
| D4 | Auth email templates in 7 languages | `supabase/templates/*.html`, `supabase/config.toml` | L | Owner (applied in the dashboard) |
| E1 | User and role management | `supabase/migrations/20261210000400_staff_administration.sql`, `src/features/admin/AdminUsersPage.tsx` | H (admins can no longer write roles directly; only through audited functions) | — |
| E2 | Department and category configuration | same migration, `src/features/admin/AdminReferencePage.tsx` | M (direct table writes revoked) | — |
| E3 | CSV export without personal data | same migration, `AdminReportsPage.tsx` | M | Owner (columns) |
| E4 | Bulk assignment | `AdminReportsPage.tsx`, `src/data/reports.ts` | M | — |
| E5 | Staff guide | `docs/staff-guide.md` | L | Owner |
| F1 | Screen-reader test plan and log | `docs/a11y-test-log.md` | L | Needs human testers |
| F2 | Tifinagh font in production | `src/styles/app.css` (already self-hosted), build check | L | — |
| F3 | Design-system page (dev only) | `src/features/dev/DesignSystemPage.tsx`, `docs/design-system.md` | L | — |
| G1 | Error tracking with PII scrubbing | `src/observability/*`, `tests/observability/*` | M | Owner (Sentry account, DPA) |
| G2 | Uptime checks | `.github/workflows/uptime.yml`, `scripts/uptime-check.ts` | L | Owner (on-call channel) |
| G3–G5 | Staging, migration pipeline, preview deploys | `.github/workflows/database.yml`, `.github/workflows/preview.yml` | H | Owner (staging project, approvals) |
| G6 | Dependabot and gitleaks | `.github/dependabot.yml`, `.github/workflows/deploy.yml`, `.gitleaks.toml` | L | — |
| G7 | Backups and restore drill | `docs/runbook.md` | M | Needs staging |
| G8 | Bundle budget | `scripts/check-bundle-budget.ts`, `perf-budget.json` | L | — |
| G9 | Load test | `load/public-map.js` | L | Needs staging |
| G10 | Fake staging seed | `supabase/seed/staging.sql` | L | — |
| H | Architecture, contributing, runbook, incident response, ADRs, env | `docs/*`, `CONTRIBUTING.md` | L | — |

Commit order: docs → legal pages → product pages → notifications → admin tools → accessibility →
engineering platform → documentation. Every commit keeps `npm run verify` (which runs
`supabase/tests/rls.test.sql` through PGlite) green.

## Notes on the brief

- The brief mentions a palette switcher (`balagh.palette`). The app has no palette setting: the
  appearance setting is the Aïn Diab Light / Dark / Device theme. Settings and the privacy policy
  describe what exists. The ADR on design tokens records this.
- Labels for reference data: the database check `labels_complete` requires fr, ar, ary and en.
  The admin configuration form asks for all seven languages; the database rule is unchanged.
