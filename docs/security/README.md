# Balagh security architecture

Defence in depth for the citizen app, the staff back office and the Supabase backend, plus a
strictly defensive deception layer (detect, log, tarpit, quarantine, alert; never counter-attack).

Nothing in this document is applied automatically. Migrations, Edge Functions, Cloudflare rules
and dashboard settings are rolled out by hand, following the checklist in section 4.

## 1. Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (React SPA)"]
    UI["Forms + honeypot field + fill-time check"]
    TS["Turnstile widget (optional)"]
    MFA["StaffMfaGate (AAL2 for staff)"]
  end

  subgraph Edge["Cloudflare / Vercel edge"]
    WAF["WAF custom rules + rate limits (IP, JA4)"]
    HDR["CSP (hashed) · HSTS · COOP · CORP"]
    DEC["/api/decoy: .env, .git, wp-admin, … tarpit 3–8 s + canary"]
  end

  subgraph Supabase
    AUTH["GoTrue: PKCE, password policy, captcha, short JWT, refresh rotation"]
    REST["PostgREST + RLS"]
    ST["Storage: 5 objects / report"]
    PHOTO["Edge fn report-photo-upload: metadata strip, no re-encode"]
    RESP["Edge fn security-responder"]
    subgraph Postgres
      RLS["RLS + guard triggers (tripwires)"]
      HT["Honeytokens: export_staff_credentials, admin_backup_dump, staff_credentials"]
      AUD["private.security_audit_logs (append-only)"]
      SC["private.abuse_scores"]
    end
  end

  UI -->|HTTPS| WAF --> REST
  UI --> AUTH
  UI -->|secure mode| PHOTO --> ST
  UI -->|legacy mode| ST
  WAF --> DEC -->|edge_event| RESP
  REST --> RLS --> AUD
  REST --> HT --> AUD
  AUD --> SC
  AUD -->|"pg_net after commit (high/critical)"| RESP
  RESP -->|ban user / revoke sessions| AUTH
  RESP -->|IP block with TTL| WAF
  RESP -->|alert| ALERT["Slack/Discord · SIEM · email"]
```

Event flow for a detection:

1. A trap fires (honeytoken RPC, decoy path, privilege escalation, form honeypot, quota, rate limit).
2. The event is written to `private.security_audit_logs` and the actor's/IP's score is bumped in
   `private.abuse_scores`. Request context (IP from the trusted header, user agent, selected JWT
   claims) is captured; secrets and auth headers are never stored.
3. For `high`/`critical` events an `AFTER INSERT` trigger posts the row to `security-responder`
   through `pg_net` (only when `pg_net` is installed and `alert_webhook_url` is set).
4. The responder applies `decide()` from `supabase/functions/_shared/responder-policy.ts`. In
   `monitor` mode (default) it only alerts; in `enforce` mode it bans the user, revokes their
   sessions and adds a Cloudflare IP block that the sweep removes when its TTL expires.
5. The attacker always receives an ordinary-looking response: synthetic data, a generic error or a
   delayed fake success. Nothing reveals that a trap fired.

### Why tripwires log outside the transaction

`guard_profile_privileges` and `guard_report_update` reject a forbidden change by raising
`42501`. The raise rolls back the whole transaction, including any audit row inserted earlier in
it, and `pg_net` only sends requests after commit. Rejected attempts are therefore recorded by
`private.record_event_autonomous`:

- `RAISE LOG 'BALAGH_SECURITY_EVENT …'` always lands in the Postgres log, whatever happens next.
- When `dblink` and the Vault secret `balagh_audit_dsn` exist, a loopback connection as the
  `balagh_audit_writer` role inserts the row in its own transaction, so it survives the rollback.
  It is throttled to 20 events per actor and 300 events overall per minute so it cannot be used to
  exhaust connections.

Successful sensitive changes (role change, status transition, visibility or department change) are
audited transactionally by `AFTER UPDATE` triggers.

## 2. Controls by layer

### Layer 1A: database (`supabase/migrations/20261209000200_security_hardening.sql`)

| Control | Implementation |
| --- | --- |
| Storage quota | `can_upload_report_object()`: 5 objects per report, advisory-locked count |
| Orphan cleanup | `list_orphan_report_objects()` (service role) + responder `sweep` |
| Race-free rate limits | `prepare_report`: advisory lock per user, 3 / 10 min and 10 / 24 h |
| Scoped staff reads | `can_read_profile()`: agents see only citizens linked to their department |
| Public map privacy | `private.public_coordinates()`: keyed 15–35 m jitter, stable per report |
| Unguessable references | `generate_report_reference()` uses `gen_random_bytes` |
| Audit log | `private.security_audit_logs`, append-only (UPDATE/DELETE/TRUNCATE blocked) |
| Staff MFA | `current_app_role()` returns `citizen` for staff on an `aal1` session when required |
| Tripwires | guard triggers call `private.tripwire()` before raising |
| Honeytokens | `export_staff_credentials()`, `admin_backup_dump()`, view `staff_credentials` |

### Layer 1B: client and auth

- `queryClient.cancelQueries()` + `clear()` on sign-out, even if the network call fails.
- `safeRedirect()` only accepts same-origin relative paths; `//`, `/\`, control characters and
  absolute URLs fall back to `/my-reports`.
- Magic-link and password-reset requests always show the same neutral message (no account
  enumeration). Errors are reduced to i18n keys; raw messages are only logged in development.
- New passwords: at least 10 characters with a letter and a digit (mirrored in `config.toml`).
  Existing weaker passwords still sign in and are sent to the reset page with a notice.
- Staff routes are wrapped in `StaffMfaGate` (TOTP enrol/challenge, then cache invalidation).
- Admin reference search is reduced to `[A-Z0-9-]{0,10}` before reaching PostgREST filters.
- Optional `report-photo-upload` Edge Function strips EXIF/XMP/comments, rejects polyglots and
  animations, and enforces size and pixel limits before storing.

### Layer 1C: edge and CI

- CSP generated from one source (`scripts/security-headers.ts`): header form for Vercel and
  Cloudflare Pages/Netlify, meta form injected at build time (pinned to the configured project).
  No `unsafe-inline`/`unsafe-eval` for scripts; the theme bootstrap script is allowed by hash.
  The only third-party map origin is `https://tiles.openfreemap.org` in `connect-src` (vector
  tiles and fonts, no key); the MapLibre worker is served from the site itself (`worker-src 'self'`).
- HSTS (2 years, subdomains, preload), COOP/CORP `same-origin`, `X-Frame-Options: DENY`,
  restrictive `Permissions-Policy`.
- Cloudflare WAF and rate-limiting rules in `security/cloudflare/`.
- CI: actions pinned to commit SHAs, `persist-credentials: false`, least-privilege tokens,
  `npm audit --audit-level=high` and `npm run verify` on every push and pull request.

### Layer 2: deception (defensive only)

| Trap | Signal | Response to the attacker |
| --- | --- | --- |
| Hidden form field `website_url` | `honeypot_form_triggered` (low) | Fake success after a random delay |
| Sign-up / report sent too fast | `honeypot_form_triggered` (low) | Fake success, decoy reference |
| Decoy paths (`/.env`, `/.git/*`, …) | `decoy_path_hit` (medium) | 3–8 s tarpit, synthetic file with canary |
| Honeytoken RPCs / view | `honeytoken_triggered` (critical) | Plausible synthetic rows, `200` |
| Role / forbidden field change | `privilege_escalation_attempt` (high) | The usual `403` |

The frontend never references honeytoken or decoy names (enforced by `tests/security/decoys.test.ts`),
so legitimate users cannot trigger them.

## 3. Files

| File | Why |
| --- | --- |
| `supabase/migrations/20261209000200_security_hardening.sql` | All database controls above; additive and idempotent |
| `supabase/tests/rls.test.sql` | Quota, rate limits, scoped reads, MFA downgrade, honeytokens, append-only log, jitter |
| `tests/db/harness.ts`, `tests/db/supabase-shim.sql` | pgcrypto and `auth.jwt()`, `auth.mfa_factors`, `auth.sessions` for PGlite |
| `supabase/config.toml` | Password policy, 15 min JWT, refresh rotation, captcha, TOTP, function JWT settings |
| `supabase/functions/security-responder/index.ts` | Ban, session revocation, Cloudflare block with TTL, alerts, sweep |
| `supabase/functions/report-photo-upload/index.ts` | Server-side photo sanitising and quota |
| `supabase/functions/_shared/*.ts` | Response policy, constant-time secret comparison, image sanitiser |
| `api/decoy.ts`, `api/_decoys.ts` | Vercel decoy endpoints with tarpit and canaries |
| `scripts/security-headers.ts`, `vite.config.ts` | Single CSP source, build-time meta CSP, no inlined fonts |
| `vercel.json`, `public/_headers` | Security headers and decoy rewrites |
| `public/robots.txt` | Keep private and decoy paths out of indexes |
| `security/cloudflare/*.json` | WAF custom rules and rate-limiting rules |
| `.github/workflows/deploy.yml` | Pinned actions, audit + verify gate |
| `src/features/auth/safeRedirect.ts` | Open-redirect fix |
| `src/features/auth/StaffMfaGate.tsx`, `src/app/guards.tsx` | AAL2 enforcement in the UI |
| `src/features/auth/AuthProvider.tsx` | Cache wipe on sign-out |
| `src/features/auth/SignInPage.tsx`, `ResetPasswordPage.tsx` | Neutral responses, captcha, traps, weak-password reset |
| `src/features/security/formTraps.tsx`, `src/domain/form-traps.ts` | Honeypot field, fill timer, decoy outcomes |
| `src/features/security/Turnstile.tsx` | Optional Cloudflare Turnstile widget |
| `src/features/report-submit/SubmitReportPage.tsx` | Report-form traps |
| `src/domain/search.ts`, `src/data/reports.ts` | Search escaping, secure upload switch |
| `src/domain/report-schema.ts`, `src/domain/limits.ts` | Password policy |
| `src/i18n/locales/*.json` | MFA, captcha and password messages in all 7 languages |
| `tests/security/*.test.ts(x)` | Redirect, sign-out, decoys, headers, responder policy, sanitiser, traps |

## 4. Rollout checklist

Do these in order, on a staging project first. Each step is reversible.

### 4.1 Database

1. Back up the project (Dashboard → Database → Backups).
2. Apply the pending migrations with `supabase db push` (they include
   `20261209000100_report_image_orphan_cleanup.sql` and `20261209000200_security_hardening.sql`).
3. Set the trusted client-IP header (`cf-connecting-ip` behind Cloudflare, otherwise
   `x-forwarded-for` is not trustworthy and should be left as is):
   ```sql
   update private.security_settings set trusted_ip_header = 'cf-connecting-ip';
   ```
4. Optional, for audit rows that survive rollbacks:
   ```sql
   create extension if not exists dblink with schema extensions;
   alter role balagh_audit_writer with login password '<long random password>';
   grant connect on database postgres to balagh_audit_writer;
   select vault.create_secret(
     'host=localhost port=5432 dbname=postgres user=balagh_audit_writer password=<same password>',
     'balagh_audit_dsn');
   ```
5. Alerts to the responder (requires `pg_net`):
   ```sql
   create extension if not exists pg_net;
   select vault.create_secret('<random 32+ byte secret>', 'security_webhook_secret');
   update private.security_settings
     set alert_webhook_url = 'https://<project-ref>.supabase.co/functions/v1/security-responder';
   ```
6. Schedule the sweep (expired IP blocks, orphaned photos):
   ```sql
   select cron.schedule('balagh-security-sweep', '*/30 * * * *', $$
     select net.http_post(
       url := (select alert_webhook_url from private.security_settings),
       headers := jsonb_build_object(
         'content-type', 'application/json',
         'x-balagh-webhook-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'security_webhook_secret')),
       body := '{"type":"sweep"}'::jsonb)
   $$);
   ```
7. Audit retention (optional, monthly): `select private.purge_security_audit_logs('400 days');`

### 4.2 Edge Functions

```sh
supabase functions deploy security-responder
supabase functions deploy report-photo-upload
supabase secrets set \
  SECURITY_WEBHOOK_SECRET=<same as the Vault secret> \
  SECURITY_RESPONDER_MODE=monitor \
  SECURITY_EXEMPT_USER_IDS=<admin uuids, comma-separated> \
  SECURITY_EXEMPT_IPS=<office IPs> \
  ALLOWED_ORIGINS=https://<your domain>
# Optional
supabase secrets set CLOUDFLARE_API_TOKEN=<token with Zone Firewall Access Rules: Edit> CLOUDFLARE_ZONE_ID=<zone id>
supabase secrets set SECURITY_ALERT_WEBHOOK_URL=<Slack or Discord webhook>
supabase secrets set SECURITY_SIEM_URL=<url> SECURITY_SIEM_TOKEN=<token>
supabase secrets set RESEND_API_KEY=<key> SECURITY_ALERT_EMAIL_TO=<addr> SECURITY_ALERT_EMAIL_FROM=<addr>
# Thresholds (defaults shown)
# SECURITY_BAN_HOURS=24 SECURITY_IP_BLOCK_HOURS=24 SECURITY_USER_BAN_SCORE=60
# SECURITY_IP_CHALLENGE_SCORE=10 SECURITY_IP_BLOCK_SCORE=100
```

Run in `monitor` mode for at least a week, review the alerts, then switch to
`SECURITY_RESPONDER_MODE=enforce`.

### 4.3 Photo uploads

1. Deploy `report-photo-upload` (above).
2. Build the frontend with `VITE_SECURE_PHOTO_UPLOAD=true` and deploy it.
3. Once no old clients remain: `update private.security_settings set direct_client_uploads = false;`

### 4.4 Auth (Dashboard → Authentication)

- Review `supabase/config.toml` against the dashboard. Do not run `supabase config push` without
  reading its header comment: it overwrites dashboard settings.
- Password policy: minimum 10, "letters and digits"; enable leaked-password protection.
- JWT expiry 900 s; refresh-token rotation with a 10 s reuse interval.
- Redirect URLs: only your production and staging origins (`/auth/callback`, `/auth/reset-password`).
- Custom SMTP, so email rate limits and sender reputation are under your control.
- MFA: enable TOTP. Ask every agent and admin to enrol (the UI offers it when a staff user without a
  factor is required to have one), then:
  `update private.security_settings set staff_mfa_required = true;`
- Turnstile: create a widget in Cloudflare, enable "Captcha protection" (Turnstile) with the secret
  key, and build the frontend with `VITE_TURNSTILE_SITE_KEY`. Enable both together, or sign-in breaks.

### 4.5 Hosting and Cloudflare

- Vercel environment variables: `SECURITY_RESPONDER_URL`, `SECURITY_WEBHOOK_SECRET`,
  `DECOY_TRUSTED_IP_HEADER` (`x-real-ip` on Vercel, `cf-connecting-ip` behind Cloudflare).
- Import `security/cloudflare/waf-custom-rules.json` and `rate-limiting-rules.json`. Rules marked
  disabled need Bot Management (JA4) or apply only to static hosting without decoy functions.
- HSTS `preload` commits every subdomain to HTTPS for two years; submit to hstspreload.org only once
  that is true.
- GitHub Pages cannot send headers or run `/api/decoy`; there the meta CSP and the Cloudflare decoy
  block rule are the fallback.
- If you change the inline theme script in `index.html`, run `npm test`: the header test fails and
  shows the expected headers with the new hash; copy them into `vercel.json` and `public/_headers`.

### 4.6 Translations

The new `mfa.*`, `auth.captcha*`, `auth.weakPasswordNotice` and `validation.passwordLettersDigits`
strings in `zgh`, `de` and `es` need review by native speakers.

## 5. Red-team test plan

Run against staging only. Set `SB=https://<ref>.supabase.co`, `ANON=<anon key>`,
`TOKEN=<access token of a test citizen>`, `SITE=https://<staging site>`.

After each test, confirm detection with:

```sql
select id, created_at, event_type, severity, actor_id, ip, metadata
from private.security_audit_logs order by id desc limit 20;
select * from private.abuse_scores order by last_seen desc limit 20;
```

and in Dashboard → Logs → Postgres, search for `BALAGH_SECURITY_EVENT`.

| # | Attack | How | Expected result |
| --- | --- | --- | --- |
| 1 | Open redirect | Unit-tested in `tests/security/redirect.test.ts` (`//evil.com`, `/\evil.com`, `https://evil.com`, `/` + newline + `//evil.com`) | Always lands on `/my-reports` |
| 2 | Cache leak after sign-out | Sign in, open My reports, sign out, press Back | No previous data; queries refetch as anonymous |
| 3 | Account enumeration | Request a magic link / reset for an existing and a non-existing email | Identical message for both |
| 4 | Decoy paths | `curl -si $SITE/.env`, `$SITE/.git/config`, `$SITE/wp-login.php` | 200 after 3–8 s, plausible content; `decoy_path_hit` with the same canary |
| 5 | Honeytoken RPC | `curl -s -X POST $SB/rest/v1/rpc/export_staff_credentials -H "apikey: $ANON" -H "Authorization: Bearer $ANON"` | 3 synthetic rows; `honeytoken_triggered` critical; alert; ban + IP block in enforce mode |
| 6 | Decoy view | `curl -s "$SB/rest/v1/staff_credentials?select=*" -H "apikey: $ANON"` | Same as 5 |
| 7 | Role escalation | `curl -s -X PATCH "$SB/rest/v1/profiles?id=eq.<my uuid>" -H "apikey: $ANON" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"role":"admin"}'` | `403`; log line + autonomous row `privilege_escalation_attempt` |
| 8 | Forbidden report change | PATCH own report with `{"status":"resolved"}` or `{"department_id":…}` | `403`; `forbidden_field_change` |
| 9 | Submission burst | Submit 4 reports within 10 minutes (or 11 in 24 h) | 4th fails with the generic "too many reports" message; `rate_limit_hit` |
| 10 | Storage quota | Upload a 6th object to `report-images/reports/<report id>/` with the citizen token | `403`; `storage_quota_exceeded` |
| 11 | Polyglot / EXIF photo | With secure uploads on, send a JPEG with GPS EXIF and an HTML payload appended after EOI | Stored file has no EXIF and ends at EOI (`exiftool`, `xxd \| tail`) |
| 12 | Animated / oversized image | Animated WebP/APNG, 11000 px PNG, 6 MB file | Generic `400`; nothing stored |
| 13 | Search injection | Admin search `),or=(id.neq.0` or `%_*` | Term reduced to `[A-Z0-9-]`; no filter injection |
| 14 | Agent profile enumeration | Agent token: `curl "$SB/rest/v1/profiles?select=id,full_name" …` | Only citizens with reports in the agent's department |
| 15 | Coordinate precision | `curl -X POST $SB/rest/v1/rpc/public_reports -H "apikey: $ANON" -d '{}'` and compare with the exact location of your own test report | Offset 15–35 m, identical on every call |
| 16 | Audit tampering | As `postgres`: `update private.security_audit_logs set severity = 'info';` and `delete …` | `append-only` error; PostgREST cannot reach `private` at all |
| 17 | MFA bypass | Staff with a verified TOTP factor signs in with password only (aal1) and calls `GET $SB/rest/v1/reports?select=id` | 0 rows; UI shows the TOTP challenge |
| 18 | CSP | DevTools console on the site: `document.body.insertAdjacentHTML('beforeend','<img src=x onerror=alert(1)>')`; `curl -sI $SITE \| grep -i content-security` | Handler blocked (CSP violation); header present |
| 19 | Clickjacking | Load the site in an `<iframe>` from another origin | Refused (`frame-ancestors 'none'`, `X-Frame-Options: DENY`) |
| 20 | Form bots | Fill the hidden `website_url` field via DevTools, or submit sign-up in under 2 s | Fake success; `honeypot_form_triggered`; no account or report created |
| 21 | Responder auth | `curl -X POST $SB/functions/v1/security-responder -d '{}'` without or with a wrong secret | `401`, empty body |

Pass criteria: every attack is blocked or neutralised, every detection appears in the audit log or
the Postgres log, no response body contains a stack trace, SQL error text or a hint that a trap
fired, and no real account data appears in any honeytoken output.

## 6. Known limitations

- Report submission is not captcha-protected: inserts go straight to PostgREST, so there is no
  server-side point to verify a token. The rate limits, honeypot and fill timer cover it.
- Honeytokens do not sleep in the database (that would exhaust the connection pool); tarpitting is
  done at the edge only.
- JA4-based rules need Cloudflare Bot Management (Enterprise); Cloudflare rules only see traffic
  routed through your zone.
- `RAISE LOG` entries follow the Supabase log retention of your plan; enable the `dblink` path for
  durable records of rejected attempts.
