# Runbook

Day-to-day operations. For an outage or a data incident, start with `docs/incident-response.md`.
Configuration names are in `docs/env.md`. SQL below runs in the Supabase SQL editor (role `postgres`)
of the project named in the heading; **check the project name in the dashboard before running anything**.

## Environments

| | Production | Staging | Preview |
| --- | --- | --- | --- |
| Site | GitHub Pages (`PUBLIC_SITE_URL`) | Preview build or local | Artifact / optional Vercel URL per pull request |
| Supabase | Production project | Separate project, same region | Uses staging |
| Data | Real | Fake only (`supabase/seed/staging.sql`) | Staging |
| Migrations | Manual, approved | Automatic on merge to `main` | — |

Never copy production data to staging or to a laptop.

## Deploy and roll back the site

- Deploy: merge to `main`. `deploy.yml` verifies, scans for secrets, builds and publishes to Pages.
- Roll back: **Actions → Deploy Balagh → the last good run on `main` → Re-run all jobs**, or revert the
  commit and merge. The site is static; a rollback does not touch data.
- The build embeds the release (`VITE_APP_RELEASE` = commit SHA), visible in error tracking.

## Database migrations

1. Pull request: `database.yml` runs the PGlite migration and RLS tests and rejects edits to existing
   migrations.
2. Merge to `main`: pending migrations are pushed to **staging** (dry run printed first).
3. Production: **Actions → Database → Run workflow → target `production`**. It re-applies staging,
   then waits for a reviewer on the `production` environment. Read the dry-run list before approving.
4. Rolling back: there are no down-migrations. Write a new additive migration that restores the previous
   behaviour (for a function, re-create the previous definition). If data was damaged, see Backups.

Do not run migrations from a laptop against production.

## Staging seed

In the staging SQL editor, in one session:

```sql
set app.environment = 'staging';
-- paste supabase/seed/staging.sql
```

It refuses to run without that setting. It adds 20 fake citizens, one agent per department, one admin
(all `@example.test`, no password, emails off) and 300 reports. Clean-up queries are at the end of the
file. Testers sign up normally on staging and are promoted with `public.admin_set_role`.

## Backups and restore drill

What is backed up:

- **Database**: Supabase daily backups (retention depends on the plan). Point-in-Time Recovery if the
  owner enables it (`docs/owner-checklist.md`).
- **Storage (report photos)**: **not** included in database backups. Photos are evidence attached to a
  report, not the record itself; losing them does not lose reports. If the owner wants photo backups,
  that is a separate decision (cost, retention, data protection) recorded in the checklist.
- **Code and schema**: this repository (migrations are the schema).

### Restore drill (quarterly, on staging)

The drill proves that a backup can be restored and measures how long it takes. It uses staging so no
production data is copied.

1. Note the time. In staging, record row counts:
   ```sql
   select (select count(*) from public.reports) reports,
          (select count(*) from public.status_history) history,
          (select count(*) from public.profiles) profiles;
   ```
2. Dashboard → staging → **Database → Backups**: restore the latest daily backup (or a PITR timestamp)
   — preferably with **Restore to a new project** so staging keeps running.
3. In the restored project, run the same counts and open `/` and `/map` of a preview build pointed at it.
   Check that RLS still applies: `begin; set local role anon; select count(*) from public.reports; rollback;`
   is refused or returns 0.
4. Record the result below, then delete the temporary project.

| Date | Backup used | Time to usable | Counts match | By |
| --- | --- | --- | --- | --- |
| _not run yet_ | | | | |

Production restore (real incident only): the owner decides, following `docs/incident-response.md`.
Restoring overwrites everything written since the backup; export the newer rows first if possible.

## Status emails

How it works: `transition_report()` enqueues a row in `private.notification_outbox`; `pg_net` calls
`notify-status` with the row id after commit; the function sends through Resend and marks the row.
At most `per_report_daily_limit` (default 5) emails per report per 24 hours; the rest are `suppressed`.

```sql
-- Health: counts by state for the last 24 hours
select state, count(*) from private.notification_outbox
where created_at > now() - interval '24 hours' group by state;

-- Recent failures (codes only, never addresses)
select id, attempts, last_error, updated_at from private.notification_outbox
where state = 'failed' order by updated_at desc limit 20;
```

| Symptom | Check | Action |
| --- | --- | --- |
| Everything `pending` | `select webhook_url from private.notification_settings;` and Vault `notification_webhook_secret` | Set both (`docs/owner-checklist.md`); `pg_net` enabled. |
| `failed` with `provider_rejected` / `provider_unreachable` | Resend dashboard (domain, quota) | Fix the provider; the retry job resends rows up to 2 days old, 5 attempts each. |
| `failed` with `not_configured` | `RESEND_API_KEY`, `EMAIL_FROM` on `notify-status` | Set them; then `select public.retry_status_emails();`. |
| Retries not happening | `select * from cron.job where jobname = 'status-email-retry';` | Re-create the schedule from the checklist. |
| 401 in function logs | `NOTIFY_WEBHOOK_SECRET` differs from the Vault secret | Set the same value in both. |
| Unsubscribe links fail | `UNSUBSCRIBE_SECRET` changed or shorter than 32 characters | Restore the previous value; rotating breaks links already sent. |

- **Pause all status emails**: `update private.notification_settings set webhook_url = null;`
  (emails queue as `pending`; set the URL back and run `select public.retry_status_emails();`).
- **Resend manually**: `select public.retry_status_emails(100);`
- Logs carry codes only. Do not add addresses or report content to logs while debugging.

## Telegram new-report alerts

A dashboard database webhook (`balagh-telegram-reports`, after insert on `public.reports`) calls
`telegram-report-notify`, which waits up to about 12 seconds for the photos, then posts the report to
`TELEGRAM_CHAT_ID`. The webhook is not in a migration because its definition holds the service-role
key; recreate it in **Dashboard → Database → Webhooks** if it is ever lost. If alerts stop, check the
function logs for `Telegram API error` (bot removed from the chat, token revoked).

## Uptime alerts

`uptime.yml` checks every 10 minutes and posts to `ONCALL_WEBHOOK_URL` when one fails:

| Check | Means | First step |
| --- | --- | --- |
| `site` | Pages down or the build is broken (`id="root"` missing) | githubstatus.com; last deploy run; roll back. |
| `auth` | Supabase Auth unhealthy | status.supabase.com; project dashboard → Logs. |
| `public_map` | API or database unhealthy, or the RPC errors | Dashboard → Logs (Postgres, API); recent migration? |

A failing run links to its logs. Two consecutive failures open an incident.

## Load test

Against staging only, before a launch or after a change to `public_reports` or its indexes:

```sh
k6 run -e TARGET=staging -e SITE_URL=<preview URL> -e SUPABASE_URL=<staging URL> \
  -e SUPABASE_ANON_KEY=<staging anon key> load/public-map.js
```

Thresholds: errors < 1 %, p95 < 800 ms for the map, < 500 ms for reference data. Record results:

| Date | Peak users | Map p95 | Errors | Notes |
| --- | --- | --- | --- | --- |
| _not run yet_ | 50 | | | |

## Security events

Tripwires, honeytokens and the responder are described in `docs/security/README.md`. Alerts arrive on
`SECURITY_ALERT_WEBHOOK_URL`. Treat an alert on a honeytoken as a possible incident.

## Rotating secrets

| Secret | Where | Impact of rotating |
| --- | --- | --- |
| `NOTIFY_WEBHOOK_SECRET` / Vault `notification_webhook_secret` | Function secret and Vault | Change both together; emails queue meanwhile. |
| `SECURITY_WEBHOOK_SECRET` / Vault `security_webhook_secret` | Same | Change both together. |
| `UNSUBSCRIBE_SECRET` | Function secret | Old unsubscribe links stop working. |
| `CONTACT_HASH_SALT` | Function secret | Rate-limit counters restart. |
| `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY` | Function secrets | None if replaced at once. |
| Service-role key, JWT secret | Supabase dashboard | Signs everyone out; redeploy functions. Incident only. |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` | GitHub environments | Update both environments. |
