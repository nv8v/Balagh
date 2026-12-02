# Balagh 📯

Une plateforme intelligente pour simplifier l'accès aux services et à l'information.

Balagh est une solution numérique conçue pour faciliter les interactions entre les citoyens et les services concernés, en centralisant les démarches, les informations et les outils de communication au sein d'une plateforme accessible et intuitive.

## Présentation du projet :

Développé dans le cadre d'un hackathon, Balagh vise à exploiter le potentiel du numérique pour proposer une expérience plus simple, rapide et accessible.

La plateforme s'inspire notamment de fonctionnalités telles que la prise de photos et la traduction, afin de rendre l'accès à l'information plus fluide et de réduire les obstacles liés à la communication.

## Objectifs :

- Simplifier l'accès aux informations et aux services.
- Faciliter la communication grâce aux outils numériques.
- Améliorer l'expérience utilisateur à travers une interface intuitive.
- Exploiter la technologie pour répondre à des besoins concrets.

## Fonctionnalités principales :

- Prise de photos : permettre la capture de contenus directement depuis la plateforme.
- Traduction : faciliter la compréhension des informations dans différentes langues.
- Accessibilité : proposer une expérience simple et adaptée aux utilisateurs.
- Centralisation : regrouper les fonctionnalités essentielles dans un espace unique.

## Vision :

Notre ambition est de faire de Balagh une solution évolutive, capable de s'adapter aux besoins des utilisateurs et de contribuer à une transformation numérique plus accessible et inclusive.

## Technologies utilisées :

- **Frontend :** React 19, Vite, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query, React Hook Form + Zod, i18next, Leaflet + OpenStreetMap, lucide-react.
- **Backend :** Supabase (PostgreSQL + PostGIS, Auth, Storage), sécurisé par Row Level Security.
- **Langues :** français (par défaut), arabe, darija marocaine et anglais, avec prise en charge complète du RTL.

Voir la documentation technique ci-dessous, ainsi que [l'architecture](docs/architecture.md), [les design tokens](docs/design-tokens.md) et [le guide i18n](docs/i18n.md).


## Équipe du projet

| Profil | Nom | Rôle |
|:---:|:---:|---|
| <img src="https://github.com/nv8v.png" width="60" height="60" style="border-radius:50%"> | Saad El-Manyani | Gestion de projet |
| <img src="https://github.com/RachidStoreMA.png" width="60" height="60" style="border-radius:50%"> | Aala Ayoub | Presentation de projet |
| <img src="https://github.com/EH-Mohamed.png" width="60" height="60" style="border-radius:50%"> | Mohamed ELharrims | Developeur |
| <img src="https://github.com/benguadomar.png" width="60" height="60" style="border-radius:50%"> | Omar bneguade | UI/UX Design |
| <img src="https://github.com/bahriamine570-boop.png" width="60" height="60" style="border-radius:50%"> | Mohamed Amine Bahri | Recherche & Innovation |
---

<div align="center">Balagh — La technologie au service de tous.

Projet réalisé dans le cadre de `SparkX` hackathon.

</div>

---

## Documentation technique (English)

### 1. Local development

Requirements: Node.js 20+ and a Supabase project dedicated to Balagh (never share a project, bucket or keys with another app).

```bash
npm install
cp .env.example .env        # then fill in the two values below
npm run dev                 # http://localhost:5173
```

| Variable | Where to find it |
|---|---|
| `VITE_SUPABASE_URL` | Supabase dashboard → Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Same page → `anon` / publishable key |

Only these two values reach the browser. **Never** put the service-role (secret) key in a `VITE_` variable: the app refuses to start with one and shows a warning instead. Without any configuration, the landing page works and data pages show setup instructions.

#### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run typecheck` / `npm run lint` | Type-check (strict) and lint |
| `npm test` | Unit tests, i18n parity, contrast checks, design/security guardrails, and every migration + RLS test against an embedded Postgres (PGlite + PostGIS) |
| `npm run check:i18n` | Fails if any language is missing a key, has an empty string, invalid ICU syntax, mismatched placeholders, or if code references an unknown key. Runs automatically before `npm run build`. |
| `npm run build` / `npm run preview` | Production build and local preview of `dist/` |
| `npm run verify` | All of the above in sequence |

`scripts/local-reference-api.ts` is a **verification tool only**: it serves seed reference data from PGlite through a tiny subset of the Supabase REST API so forms and maps can be checked without a project. It is not a backend and must not be deployed.

---

### 2. Supabase setup

#### 2.1 Database

Using the Supabase CLI (recommended):

```bash
npx supabase login
npx supabase init            # once; keeps the existing supabase/migrations
npx supabase link --project-ref <your-project-ref>
npx supabase db push         # applies supabase/migrations in order
psql "$SUPABASE_DB_URL" -f supabase/seed.sql      # reference data only
```

Without the CLI: open the SQL editor and run each file of `supabase/migrations/` in filename order, then `supabase/seed.sql`.

The migrations enable PostGIS, create every table with RLS enabled, create the private `report-images` storage bucket (5 MB, JPEG/PNG/WebP) with its policies, and install the lifecycle functions. The seed contains **reference data only** (city, prefectures, arrondissements, neighbourhoods, departments, categories) — never reports or users. Entries that could not be verified against an official source are marked `-- TODO: verify` (see [Unverified reference data](#5-unverified-reference-data)).

#### 2.2 Prove the policies

```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
```

The script impersonates anonymous, citizen, agent and admin users, asserts what each may and may not do, and rolls everything back. It prints `RLS tests passed` on success. The same file runs in `npm test` against PGlite.

#### 2.3 Authentication

Dashboard → Authentication:

- **Providers:** enable Email (password sign-in and magic links). Keep "Confirm email" on.
- **URL configuration:** set *Site URL* to your production URL and add redirect URLs for every environment, e.g. `https://balagh.example.ma/auth/callback` and `http://localhost:5173/auth/callback`.
- **Rate limits / CAPTCHA:** keep Supabase's default auth rate limits. To add a CAPTCHA, enable hCaptcha or Turnstile under Auth → Bot and Abuse Protection and pass `captchaToken` in `src/features/auth/SignInPage.tsx` (the only place that calls the auth API).
- **Email templates:** optional; translate them if your users need non-French emails.

#### 2.4 Admin bootstrap

New accounts are always citizens; roles cannot be granted from the browser (a trigger blocks it). Create the first administrator from the SQL editor (it runs as `postgres`, which is trusted):

```sql
-- 1. Sign up in the app with the administrator's email, confirm it, then:
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.ma');

-- Agents are scoped to one department:
update public.profiles set role = 'agent', department_id = 'roads'
where id = (select id from auth.users where email = 'agent@example.ma');
```

After that, administrators can manage roles directly in `profiles` (their own RLS policy allows it).

---

### 3. Deployment

Any static host works; the app is a single-page application.

1. Build settings: install `npm ci`, build `npm run build`, output directory `dist`.
2. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (set them in the host's dashboard, not in the repository).
3. SPA fallback: included for Vercel (`vercel.json`) and Netlify (`public/_redirects`). Other hosts must rewrite unknown paths to `/index.html`.
4. Add the deployed URL's `/auth/callback` to Supabase redirect URLs.
5. Map tiles: the app uses `tile.openstreetmap.org`, which is fine for low traffic but subject to the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/). For production traffic, switch `TILE_URL` in `src/features/map/leaflet-setup.ts` to a commercial or self-hosted tile service.

---

### 4. Key decisions

- **Anonymous submission is not allowed.** Citizens sign in (password or magic link) so they can follow their reports in "My reports" and so abuse can be limited per account. The database caps submissions at 10 per account per rolling 24 hours (`rate_limited`), on top of Supabase Auth rate limits; a CAPTCHA can be added at sign-in (see 2.3).
- **Coordinates:** `lat`/`lng` columns with range checks, plus a generated PostGIS `geography(Point, 4326)` column with a GIST index. Clients write plain numbers; spatial queries use the geography column. Points must fall inside the city's bounds (checked by trigger, configurable per city).
- **Photos:** resized to 1600 px and re-encoded to WebP in the browser. Re-encoding strips all EXIF metadata, including GPS, regardless of whether the citizen shares their location — stricter than required. Stored in a private bucket; read through short-lived signed URLs that the storage policy only grants for public reports, their owner, or responsible staff.
- **Lifecycle:** `submitted → under_review → accepted → in_progress → resolved`; `rejected` (terminal, reason required) from `submitted` or `under_review`. Only `transition_report()` can change a status; it checks the caller's role and department and writes `status_history`.
- **Public data:** the public map reads `public_reports()`, which returns category, status, location, date and a thumbnail path — never the reporter, address or description. Rejected and hidden reports are excluded.

---

### 5. Unverified reference data

All marked `-- TODO: verify` in `supabase/seed.sql`:

- The 8 prefectures of arrondissements and the 16 arrondissements of Casablanca, and which prefecture each belongs to (to be checked against the decree in the Bulletin officiel and the Commune de Casablanca).
- Arabic, Darija and English spellings of those names.
- All 17 seeded neighbourhoods and their arrondissement (`neighborhoods.verified = false`).
- Casablanca's bounding box (approximate envelope used to validate locations).
- Department names (generic municipal functions, not the commune's organisation chart).

---

### 6. Verification status

Migrations, seed and RLS policies are executed and tested against real Postgres semantics (PGlite + PostGIS); the frontend is type-checked, linted, unit-tested and built; forms, photo processing, maps and RTL were checked in a browser against seed reference data. **End-to-end flows against a live Supabase project (sign-up, upload, admin actions) still need to be run once a project is connected.**
