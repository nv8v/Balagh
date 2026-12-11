# Owner checklist

Everything below needs a legal decision, a dashboard setting or a third-party account. None of it
was done automatically. Tick items as they are completed and record who did them.

## Legal and compliance (Law 09-08, CNDP)

Confirm each point with a Moroccan lawyer; the list is a starting point, not advice.

- [ ] Name the data controller (the commune, a delegated body or the project) and a contact for
      data-protection requests. Put it in the privacy policy (`src/content/legal/*`, section "Who is
      responsible").
- [ ] CNDP prior formality: declaration (déclaration préalable) or authorisation (autorisation
      préalable) for the processing. Location data, photos of public space and staff accounts may
      raise the level; ask whether a public-body exemption applies.
- [ ] Cross-border transfer authorisation: Supabase, Vercel, Cloudflare, Resend and Sentry host data
      outside Morocco. Ask whether a CNDP transfer authorisation is needed for each and which
      region to choose (EU regions are generally preferred).
- [ ] Information notice (article 5): confirm the privacy policy covers identity of the controller,
      purposes, recipients, rights, and whether answers are mandatory.
- [ ] Display the CNDP receipt or authorisation number in the privacy policy once received.
- [ ] Approve the retention periods marked "proposed" in `docs/data-inventory.md`.
- [ ] Have the privacy policy, terms and retention schedule reviewed in every language; zgh, es and de
      also need a native-speaker review.
- [ ] Approve the staff public-data rules (privacy policy section and `docs/staff-guide.md`).
- [ ] Decide on anonymous reporting: choose (a), (b) or (c) in `docs/adr/0005-anonymous-reporting.md`.
- [ ] Sign data-processing agreements with Supabase, the host, Resend and Sentry.
- [ ] **Telegram new-report alerts** (`telegram-report-notify`, already live): every new report's
      description, address, exact coordinates and photos are posted to a Telegram chat. This is not in
      the privacy policy yet. Decide with the lawyer whether it may continue as is (Telegram is outside
      Morocco; transfer authorisation, who is in the chat), should send less (for example no exact
      coordinates or description), or should be replaced by staff email. Then update the privacy policy.
      The feature is unchanged until you decide.

## Supabase

- [ ] Create a **staging** project in the same region as production. Record its ref in GitHub
      environment `staging` (secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`,
      `SUPABASE_PROJECT_REF`).
- [ ] Create GitHub environment `production` with **required reviewers**; add the same three secrets
      for the production project. The migration workflow waits for this approval.
- [ ] Apply the new migrations to staging first (the workflow does this on merge to `main`).
      First time: run **Actions → Database → Run workflow → staging** and read the `--dry-run` output.
      The Supabase CLI is pinned to 3.5.0 and was not run from this environment; if `link` or
      `db push` complain, adjust the version in `.github/workflows/database.yml`.
- [ ] Before the first CI migration on the current project (`smsepkbdhxpjfqlnmeew`): its migration
      history was written by the dashboard/MCP with apply-time versions (for example `20261203182353`)
      instead of the file names (`20261201000100`). Run `supabase migration list` and
      `supabase migration repair` so the CLI does not try to re-apply migrations that already ran.
- [ ] Production migrations: **Actions → Database → Run workflow → production**. It re-applies to
      staging first, then waits for a reviewer on the `production` environment.
- [ ] Load `supabase/seed/staging.sql` into staging only (fake citizens). Never copy production data.
- [ ] Auth → Email templates: paste `supabase/templates/*.html` (or run `supabase config push`
      after reviewing `supabase/config.toml`). Set the subjects listed in `supabase/templates/README.md`.
- [ ] Auth → SMTP: configure the email provider (below) so templates and rate limits apply.
- [ ] Auth → URL configuration: add `/settings` and `/auth/callback` of production and staging.
- [ ] Database → Extensions: enable `pg_net` and `pg_cron` (notifications and sweeps).
- [ ] Status emails: store a random secret of 32+ characters in Vault as `notification_webhook_secret`
      and as the Edge Function secret `NOTIFY_WEBHOOK_SECRET`. Then run
      `update private.notification_settings set webhook_url = 'https://<ref>.supabase.co/functions/v1/notify-status';`
      Emails are queued but not sent until both are set.
- [ ] Schedule the retry every 10 minutes: `select cron.schedule('status-email-retry', '*/10 * * * *', 'select public.retry_status_emails()');`
- [ ] Legal: confirm that status emails may be **on by default** (current choice: on, opt-out in
      Settings and in every email) or ask for opt-in. Changing the default is a one-line migration.
- [ ] Set `UNSUBSCRIBE_SECRET` (32+ random characters, same value for `notify-status` and
      `unsubscribe`) and `PUBLIC_SITE_URL` (with the trailing slash). Rotating the secret breaks
      unsubscribe links in emails already sent.
- [ ] Deploy Edge Functions `delete-account`, `contact`, `notify-status` and `unsubscribe` and set their
      secrets (`docs/env.md`).
- [ ] Send one status email and one auth email of each type to a test account on staging, in French and
      in Arabic (right-to-left), and check that they display correctly and that the unsubscribe link works.
- [ ] Staff administration: after migration `20261210000400`, departments and categories can be changed
      only from `/admin/reference` (or the SQL editor). Make sure at least **two** administrators exist
      and have enrolled two-step verification before switching on `staff_mfa_required`.
- [ ] Have the Darija and Tamazight admin labels (users, departments, export) reviewed by native speakers.
- [ ] Decide where staff may keep CSV exports and for how long (the guide says work systems only,
      deleted after use).
- [ ] Backups: confirm the plan's daily backups; enable Point-in-Time Recovery if the plan allows.
      Run the restore drill on staging and record the time in `docs/runbook.md`.

## Email provider (Resend or equivalent)

- [ ] Create the account, verify the sender domain (SPF, DKIM, DMARC).
- [ ] Create an API key restricted to sending; store it as `RESEND_API_KEY` in Edge Function secrets.
- [ ] Choose the contact recipient address (`CONTACT_TO_EMAIL`) and the sender (`EMAIL_FROM`).

## Map tiles (OpenFreeMap)

The maps load vector tiles and label fonts from `tiles.openfreemap.org` (OpenFreeMap, run by
Hyperknot Software Kft, served through Cloudflare). There is no account or API key. The requests
carry the visitor's IP address and the tile coordinates of the area on screen; they never carry
report IDs, account data or the exact pin.

- [ ] Legal decision: confirm with the lawyer whether the privacy policy must name OpenFreeMap and
      Cloudflare as recipients of visitors' IP addresses, and add the sentence in every language.
- [ ] OpenFreeMap is free, provided as-is, and may stop without notice. Choose a fallback before
      relying on it: self-host the OpenFreeMap tiles, or a paid provider (needs an account and a key,
      then change `TILEJSON_URL` / `GLYPHS_URL` in `src/features/map/style.ts` and `MAP_TILES` in
      `scripts/security-headers.ts`). Until then, an outage shows pins on a blank background.
- [ ] Have a native speaker review the new map strings in Amazigh (zgh) and Darija (ary)
      (`map.*`, `publicMap.list*`, `admin.stats.view*`, `admin.stats.hotspotsHint`).
- [ ] Decide on the staff "Open in OpenStreetMap" link on the report detail page (existing feature):
      it sends the exact coordinates to openstreetmap.org in the URL when clicked. Keep or remove.

## Photo pins, required photos and the density layer

- [ ] Have a native speaker review the new strings in Amazigh (zgh) and Darija (ary):
      `photos.upload*`, `photos.hint`, `photos.camera*`, `validation.photoRequired`, `common.required`,
      `map.density*`, `help.step3Body`.
- [ ] Decision: "at least one photo" is enforced in the browser only. The server still accepts a
      report without a photo (reports are inserted first, photos uploaded after), so a script calling
      the API directly can skip it. Enforcing it in the database needs an additive migration and RLS
      tests; it was left out on purpose. Say if you want it.
- [ ] Photos chosen from the gallery cannot be proven to have been taken at the reported place (camera
      shots are marked `in_app_camera`, gallery ones `device_upload` in the upload metadata). Staff
      should treat them accordingly.
- [ ] The map shows a thumbnail of each report's photo to every visitor, as the public list already
      did. Confirm this is acceptable under the privacy notice (faces, number plates).

## Error tracking (Sentry or equivalent)

- [ ] Create the organisation and a browser project in the EU region; sign the DPA.
- [ ] Turn off "Store IP addresses" / enable "Prevent storing of IP addresses" in project settings,
      and enable server-side data scrubbing (defaults plus `email`, `lat`, `lng`).
- [ ] Set `VITE_SENTRY_DSN` as a repository **variable** (the DSN is public). Builds without it send
      nothing. Source maps are published with the site, so Sentry resolves stack traces without an
      upload token; no Sentry secret is needed in CI.
- [ ] If production moves to Vercel or Cloudflare Pages, add the Sentry ingest origin to
      `connect-src` in `vercel.json` / `public/_headers` (the GitHub Pages meta CSP adds it automatically).
- [ ] Set an alert rule (new issue, or more than 20 events in 5 minutes) to the on-call channel.

## Uptime and on-call

- [ ] Choose the on-call channel (Slack, Discord or email) and set `ONCALL_WEBHOOK_URL` as a
      repository secret for `.github/workflows/uptime.yml`.
- [ ] Optional but recommended: an external uptime service (Better Stack, UptimeRobot) with the
      three checks in `docs/runbook.md`, because GitHub's scheduled workflows can be delayed.

## GitHub

- [ ] Enable Dependabot alerts and security updates (Settings → Code security). The version-update
      config is in `.github/dependabot.yml`.
- [ ] Enable secret scanning and push protection.
- [ ] Protect `main`: require the `verify`, `secrets` and `database-tests` checks and one review.
- [ ] Preview builds: set repository **variables** `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`
      (and `STAGING_TURNSTILE_SITE_KEY` if staging uses captcha). Every pull request then uploads a
      `preview-dist` artifact built against staging. Never point these at production.
- [ ] Optional, a third-party account decision: hosted preview URLs on Vercel. Set the secrets
      `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; production stays on GitHub Pages.
      Add the Vercel preview domain to staging Auth → URL configuration and to `ALLOWED_ORIGINS`.

## Accessibility

- [ ] Run the screen-reader test plan in `docs/a11y-test-log.md` with real assistive technology
      (NVDA + Firefox, VoiceOver macOS and iOS, TalkBack) and record the results.

## Security hardening rollout

- [ ] The earlier security checklist in `docs/security/README.md` still applies.
