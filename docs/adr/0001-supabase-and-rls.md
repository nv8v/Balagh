# ADR 0001: Supabase with Row Level Security as the security boundary

- Status: Accepted (records the existing design)
- Date: 2026-12-09

## Context

A small team runs Balagh for a commune. It needs accounts, a relational database with geography,
private photo storage and a few server-side tasks, with little operations work and data hosted in a
region the owner chooses.

## Decision

- Use **Supabase**: Postgres with PostGIS, Auth, Storage and Edge Functions (Deno).
- The browser talks to Supabase directly with the public anon key. **Row Level Security on every table
  is the boundary**; the front end is never trusted to hide data.
- Writes that carry business rules go through `security definer` functions (`prepare_report`,
  `transition_report`, `admin_set_role`, …) with `search_path = ''`, explicit grants and audit rows.
  Direct table writes for those cases are revoked.
- Anything that needs a secret (email provider, Turnstile, service role) runs in an Edge Function.
- Schema changes are additive migrations in `supabase/migrations/`, tested with
  `supabase/tests/rls.test.sql` in PGlite on every commit.

## Consequences

- One place to reason about access: the policies and functions. A mistake there is a data leak, so
  every policy change needs tests for each role and review by the owner.
- No custom API server to run or patch.
- Coupled to Supabase features (Auth, Vault, `pg_net`, `pg_cron`). Moving away would mean replacing
  Auth and the Edge Functions; Postgres data and migrations stay portable.
- The PGlite harness shims Supabase-only parts (`auth`, `storage`, roles; Vault and `pg_net` are absent); behaviour that depends on
  the real services (email delivery, `pg_net`) is checked on staging.
