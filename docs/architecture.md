# Architecture

## Layers

```
src/
  app/            router (lazy routes), providers, layout, guards, setup/not-found pages
  features/       one folder per feature: landing, auth, report-submit, public-map,
                  my-reports, admin, map (Leaflet), reports-ui (shared report widgets)
  shared/ui/      design-system primitives (Button, Field, Card, Dialog, Toast, States…)
  domain/         pure logic: status machine, limits, Zod schemas, image processing, error mapping
  data/           Supabase client, typed queries/mutations (TanStack Query), database types
  i18n/           i18next setup, languages, formatting, locales/{fr,ar,ary,en}.json
  theme/          theme preference store (system / light / dark)
  styles/app.css  design tokens and Tailwind v4 configuration
supabase/
  migrations/     ordered SQL migrations (schema, RLS, storage, functions)
  seed.sql        reference data only
  tests/          rls.test.sql (runs on Supabase via psql and in npm test via PGlite)
```

UI components never talk to Supabase directly; they call hooks in `src/data`. Domain rules live in `src/domain` and are mirrored by database constraints — tests compare both (status transitions, length limits, photo limits).

## Library choices

| Concern | Library | Why |
|---|---|---|
| Routing | React Router 8 | Route-level `lazy()` code-splitting and nested layouts for citizen/admin areas. |
| Server state | TanStack Query 5 | Caching, invalidation after mutations and first-class loading/error states. |
| Forms | React Hook Form + Zod | Accessible uncontrolled forms; one schema whose limits mirror the database. |
| i18n | i18next + react-i18next + ICU | Instant language switching and correct Arabic plural categories. |
| Maps | react-leaflet + react-leaflet-cluster | Standard Leaflet bindings with clustering; OSM tiles. |

## Security model

- The browser holds only the project URL and anon key. `src/config/env.ts` refuses service-role/secret keys.
- Every table has RLS enabled with explicit policies (see the table below). Default Supabase grants are tightened with explicit column-level `GRANT`s.
- Privileged operations are `SECURITY DEFINER` functions with fixed `search_path`: `transition_report`, `public_reports`, `report_stats`, role helpers.
- Triggers enforce what policies cannot: no role escalation (`guard_profile_privileges`), no direct status edits and limited citizen edits (`guard_report_update`), server-side defaults, bounds check and rate limit on insert (`prepare_report`), max 5 photos.

| Table | anon | citizen | agent | admin |
|---|---|---|---|---|
| cities, prefectures, arrondissements, neighborhoods, categories, departments, report_status_transitions | read | read | read | read/write |
| profiles | – | read/update own (not role/department) | read all | read/update all |
| reports | via `public_reports()` only | insert own; read own; update description/address/neighbourhood while submitted | read/update own department | all |
| report_images | read if report public | insert/read own while submitted | own department | all |
| status_history | – | read own, non-internal | own department | all (writes only via functions) |
| storage `report-images` | signed read if report public | upload to own report folder | own department | all |

## Data flow: submitting a report

1. The form validates with Zod (same limits as the database).
2. Photos are resized/re-encoded client-side (EXIF removed).
3. `insert into reports` — the trigger sets owner, status, department, reference; RLS checks ownership; the after-insert trigger writes the first `status_history` row.
4. Each photo is uploaded to `reports/{report_id}/{uuid}.webp` (storage policy: owner, report still submitted), then a `report_images` row is inserted.
5. Database errors (`rate_limited`, `location_out_of_bounds`, …) are mapped to translated messages by `src/domain/errors.ts`.

## Testing

- `tests/db`: applies every migration and the seed to PGlite (with PostGIS and a Supabase auth/storage shim), checks RLS is enabled everywhere, idempotency, and runs `supabase/tests/rls.test.sql`.
- `tests/domain`: lifecycle parity with SQL, limits parity with SQL, validation, photo rules, config safety.
- `tests/i18n`: catalogue completeness (via `scripts/check-i18n.ts`), Darija distinctness, RTL/LTR and formatting.
- `tests/design`: WCAG AA contrast for every token pair in both themes; no hard-coded colours, no Tailwind palette, logical properties only, no hard-coded copy, mirrored directional icons; no secrets in source.
