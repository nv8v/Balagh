# Configuration reference

Every setting Balagh reads, where it is set, and whether it is secret. Values are never committed.
`VITE_*` variables are compiled into the public JavaScript: **never put a secret in one**.

## Front end (build time)

Set in `.env.local` for development, and in GitHub (repository secrets or variables) for builds.

| Name | Required | Public | Purpose |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Yes | Supabase project URL. Without it the app shows the setup screen. |
| `VITE_SUPABASE_ANON_KEY` | Yes | Yes | Supabase anon key (data is protected by RLS). |
| `VITE_TURNSTILE_SITE_KEY` | No | Yes | Cloudflare Turnstile site key. Set only together with CAPTCHA in Supabase Auth. |
| `VITE_SECURE_PHOTO_UPLOAD` | No | Yes | `true` sends photos through `report-photo-upload` (server-side EXIF removal). |
| `VITE_SENTRY_DSN` | No | Yes | Error tracking DSN. Empty disables it. Its origin is added to the CSP. |
| `VITE_SENTRY_ENVIRONMENT` | No | Yes | `production`, `staging` or `preview` (set by the workflows). |
| `VITE_APP_RELEASE` | No | Yes | Release name in error tracking (the workflows use the commit SHA). |

## GitHub Actions

| Name | Kind | Scope | Used by | Purpose |
| --- | --- | --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Secret | Repository | `deploy.yml`, `uptime.yml` | Production build and uptime checks. |
| `VITE_TURNSTILE_SITE_KEY`, `VITE_SECURE_PHOTO_UPLOAD`, `VITE_SENTRY_DSN` | Variable | Repository | `deploy.yml`, `preview.yml` | Optional front-end settings above. |
| `PUBLIC_SITE_URL` | Variable | Repository | `uptime.yml` | Site to check (defaults to the GitHub Pages URL). |
| `ONCALL_WEBHOOK_URL` | Secret | Repository | `uptime.yml` | Slack/Discord-compatible webhook for downtime alerts. |
| `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_TURNSTILE_SITE_KEY` | Variable | Repository | `preview.yml` | Staging project for preview builds. |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Secret | Repository | `preview.yml` | Optional hosted previews. |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` | Secret | Environments `staging` and `production` (different values) | `database.yml` | Migrations. `production` needs required reviewers. |

## Edge Function secrets

Set with `supabase secrets set NAME=value` on each project (staging and production have different
values). `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase.

| Name | Functions | Purpose |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | `contact`, `delete-account`, `unsubscribe`, `report-photo-upload` | Comma-separated site origins allowed by CORS. |
| `TURNSTILE_SECRET_KEY` | `contact` | Turnstile server key. |
| `CONTACT_TO_EMAIL` | `contact` | Commune inbox that receives contact messages. |
| `CONTACT_HASH_SALT` | `contact` | Salt for the IP hash used in rate limiting (32+ random characters). |
| `RESEND_API_KEY` | `contact`, `notify-status`, `security-responder` | Email provider key. |
| `EMAIL_FROM` | `contact`, `notify-status` | Sender, e.g. `Balagh <no-reply@…>` on a verified domain. |
| `NOTIFY_WEBHOOK_SECRET` | `notify-status` | Same value as the Vault secret `notification_webhook_secret`. |
| `UNSUBSCRIBE_SECRET` | `notify-status`, `unsubscribe` | Signs unsubscribe links (32+ characters, same value in both). |
| `PUBLIC_SITE_URL` | `notify-status` | Site URL with trailing slash, used for links in emails. |
| `SECURITY_WEBHOOK_SECRET` | `security-responder` | Same value as the Vault secret `security_webhook_secret`. |
| `SECURITY_RESPONDER_MODE` | `security-responder` | `monitor` (default, alert only) or `enforce`. |
| `SECURITY_EXEMPT_USER_IDS`, `SECURITY_EXEMPT_IPS` | `security-responder` | Never auto-blocked (admins, office). |
| `SECURITY_BAN_HOURS`, `SECURITY_IP_BLOCK_HOURS`, `SECURITY_USER_BAN_SCORE`, `SECURITY_IP_CHALLENGE_SCORE`, `SECURITY_IP_BLOCK_SCORE` | `security-responder` | Thresholds (defaults in `docs/security/README.md`). |
| `SECURITY_ALERT_WEBHOOK_URL` | `security-responder` | Chat webhook for security alerts. |
| `SECURITY_ALERT_EMAIL_TO`, `SECURITY_ALERT_EMAIL_FROM` | `security-responder` | Optional email alerts. |
| `SECURITY_SIEM_URL`, `SECURITY_SIEM_TOKEN` | `security-responder` | Optional log forwarding. |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID` | `security-responder` | Optional IP blocks at the edge. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | `telegram-report-notify` | Bot and chat for new-report alerts. |

## Database settings

Changed in the SQL editor by the owner (role `postgres`); not reachable through the API.

| Setting | Where | Purpose |
| --- | --- | --- |
| `notification_webhook_secret` | Vault | Sent by the database to `notify-status`. |
| `security_webhook_secret` | Vault | Sent by the database to `security-responder`. |
| `webhook_url`, `per_report_daily_limit` | `private.notification_settings` | `notify-status` URL (null pauses emails); emails per report per 24 h (default 5). |
| `staff_mfa_required` and the other security settings | `private.security_settings` | Require two-step verification for staff (default off); see `docs/security/README.md`. |
| `app.environment` | Session setting | Must be `staging` to run `supabase/seed/staging.sql`. |

## Dashboard settings (not in code)

Auth URL configuration, SMTP, email templates (`supabase/templates/`), CAPTCHA, MFA, backups and
Point-in-Time Recovery, extensions (`pg_net`, `pg_cron`). The steps are in `docs/owner-checklist.md`.

## Dependency updates

Dependabot (`.github/dependabot.yml`) covers npm and GitHub Actions. It does **not** see the Deno
`jsr:` imports in `supabase/functions/*/index.ts` (for example `jsr:@supabase/supabase-js@2`); review
those by hand, at least quarterly.
