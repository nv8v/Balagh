# Architecture

Balagh lets residents of Casablanca report public-space problems (roads, lighting, waste…) with a
photo and a location, follow them, and see a public map. Municipal staff triage and resolve them.

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA (Vite build)\nGitHub Pages"]
  end
  subgraph Supabase
    Auth["Auth (email OTP / password, MFA)"]
    REST["PostgREST + RPC"]
    DB[("Postgres + PostGIS\nRLS on every table")]
    Storage["Storage: report-images (private)"]
    Fn["Edge Functions (Deno)"]
  end
  Resend["Email provider (Resend)"]
  Sentry["Error tracking (Sentry, scrubbed)"]

  SPA -- anon key + user JWT --> Auth & REST & Storage
  SPA -- "contact, delete-account, report-photo-upload" --> Fn
  REST --> DB
  DB -- "pg_net: outbox id + shared secret" --> Fn
  Fn -- service role --> DB
  Fn --> Resend
  SPA -. "errors only, no personal data" .-> Sentry
```

## Front end (`src/`)

| Folder | Responsibility |
| --- | --- |
| `app/` | Router (`router.tsx`, lazy routes), layout, guards (`RequireAuth`, `RequireStaff`, `RequireAdmin`), error boundary. |
| `features/` | One folder per screen or flow: `landing`, `report-submit`, `my-reports`, `public-map`, `map`, `admin`, `settings`, `help`, `legal`, `auth`, `security`, `dev` (dev-only design system). |
| `data/` | All Supabase access (TanStack Query hooks). No component calls Supabase directly. `database.types.ts` mirrors the schema. |
| `domain/` | Pure rules shared with tests (status lifecycle, validation with zod). |
| `i18n/` | i18next with ICU messages; French bundled, the six other catalogues loaded on demand. |
| `observability/` | Error tracking, loaded only in production with a DSN; every event passes `scrub.ts`. |
| `features/map/` | MapLibre GL maps (lazy chunk, never on `/`): OpenFreeMap vector style built from the CSS tokens (`style.ts`, `palette.ts`), one shared hook owning the map and camera rule (`useMapLibre.ts`), clustered status pins (`report-layers.ts`), staff hotspot hexagons (`hexbin.ts`). Without WebGL a notice and the report list replace the map. |
| `theme/`, `styles/` | Tailwind 4 design tokens, light / dark / device theme (`docs/design-system.md`). |

Languages: `fr`, `ar`, `ary` (Darija), `zgh` (Tamazight, Tifinagh), `en`, `es`, `de`. `ar` and `ary`
are right-to-left; the layout uses logical properties only. See ADR 0003.

## Back end (`supabase/`)

- **Migrations** (`supabase/migrations/`) are the only source of the schema. They are additive and
  never edited once merged; CI rejects pull requests that change an existing one.
- **Row Level Security is the security boundary** (ADR 0001). The anon key is public. Citizens read and
  write only their own reports; agents see their department; admins see everything. Public data goes
  through `public.public_reports()`, which returns no reporter, no description and offsets the location
  by 15–35 m.
- **Status lifecycle**: only `transition_report()` changes a status. It checks the role, the allowed
  transition, writes `status_history`, and enqueues a status email.
- **Private schema** (`private.*`): rate limits, notification outbox and settings, security events. Not
  exposed through the API.
- **Edge Functions** (`supabase/functions/`):

| Function | Called by | Purpose |
| --- | --- | --- |
| `contact` | Browser (Turnstile) | Contact form; rate-limited by salted IP hash; emails the commune. |
| `delete-account` | Signed-in citizen (recent sign-in) | Erases the account; reports are kept without the person. |
| `report-photo-upload` | Signed-in citizen (optional) | Strips EXIF/GPS on the server before storage. |
| `notify-status` | Database (`pg_net`) | Sends one status email from the outbox. |
| `unsubscribe` | Link in emails | One-click opt-out with a signed token. |
| `security-responder` | Database webhook | Scores security events, alerts, optional Cloudflare blocks. |
| `telegram-report-notify` | Database webhook `balagh-telegram-reports` (Dashboard → Database → Webhooks) | Posts each new report, with photos, to the staff Telegram chat. |

## Data flows that carry personal data

`docs/data-inventory.md` lists every field, where it is stored, who can read it and how long it is kept.
Two rules hold everywhere: personal data (names, emails, phone numbers, exact coordinates, photos) never
goes to analytics, error tracking or logs, and emails contain only the reference, category and status.

## Delivery

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `deploy.yml` | Push to `main`, pull requests | Audit, typecheck, lint, tests (including RLS through PGlite), build, gitleaks; deploys to GitHub Pages from `main` only. |
| `database.yml` | Changes under `supabase/` | Database tests; staging migration on merge; production only on manual dispatch with approval. |
| `preview.yml` | Pull requests | Build against staging, uploaded as an artifact (optional Vercel preview). |
| `uptime.yml` | Every 10 minutes | Site, Auth and public map checks; alerts the on-call webhook. |

Operational procedures are in `docs/runbook.md`; incidents in `docs/incident-response.md`; security
architecture in `docs/security/README.md`; configuration in `docs/env.md`.
