# Contributing to Balagh

## Set up

```sh
npm ci
cp .env.example .env.local   # point it at a local or staging Supabase project, never production
npm run dev
```

`/dev/design-system` (development only) shows every token and component.

## Before you open a pull request

```sh
npm run verify
```

This runs the typecheck, ESLint, all Vitest suites (including `supabase/tests/rls.test.sql` against
every migration in PGlite), the production build, the font check and the bundle budget. A pull request
that does not pass `verify` is not reviewed.

## Rules

1. **One concern per commit**, with a message that says why. Keep `verify` green at every commit.
2. **Database changes are additive migrations** in `supabase/migrations/`, named
   `YYYYMMDDHHMMSS_short_name.sql`. Never edit a merged migration (CI rejects it). Every new table, view
   or function gets RLS and tests in `supabase/tests/rls.test.sql` covering anon, citizen, agent of
   another department, agent, and admin.
3. **Security definer functions** set `search_path = ''`, qualify every name, revoke `public` and grant
   only the roles that need them.
4. **No personal data** (names, emails, phone numbers, exact coordinates, photos) in logs, analytics,
   error tracking or emails. Update `docs/data-inventory.md` when you add a field.
5. **Every user-facing string** goes through i18next, in all seven catalogues (`src/i18n/locales/`).
   `npm run check:i18n` fails on missing keys or ICU mismatches. Mark machine translations for native
   review in the pull request.
6. **Accessibility (WCAG 2.2 AA)**: keyboard operation, visible focus, labels, `prefers-reduced-motion`,
   and full right-to-left layout for `ar` and `ary` (logical CSS properties only: `ms-`, `pe-`,
   `start-`…). Check the page in Arabic before asking for review.
7. **Dependencies**: add one only when the platform or an existing dependency cannot do the job, and
   say why in the pull request. GitHub Actions are pinned to a full commit SHA.
8. **Secrets** never go in the repository or in a `VITE_` variable (those are public). gitleaks runs in
   CI.

## Tests

| What | Where |
| --- | --- |
| Domain rules | `tests/domain/` |
| Database, RLS, seeds | `tests/db/`, `supabase/tests/rls.test.sql` |
| Screens | `tests/report/`, `tests/settings/`, `tests/admin/` (Testing Library) |
| Security | `tests/security/` (headers, decoys, workflows) |
| Design and performance guards | `tests/design/` |

Run one file with `npx vitest run tests/db`.

## Reviews and releases

- At least one reviewer; changes to RLS, roles, Edge Functions or workflows need the owner.
- Merging to `main` deploys the site and migrates **staging**. Production migrations are a manual,
  approved run (`docs/runbook.md`).
- Architecture decisions are recorded in `docs/adr/`. Add one when you change a boundary (hosting,
  auth, data retention, a new third party).
