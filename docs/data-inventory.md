# Personal data inventory

> **Draft for review by a qualified lawyer.** Legal bases refer to Moroccan Law 09-08 (article 4)
> and are proposals. Retention periods marked "proposed" need the owner's decision before launch.

Controller: the administration operating Balagh (to be named — see `docs/owner-checklist.md`).
Processors: Supabase (database, auth, storage, Edge Functions), the hosting provider (Vercel or
GitHub Pages), Cloudflare (if the zone is proxied), the email provider (Resend), the error tracker
(Sentry, if enabled), Telegram (new-report alerts to a staff chat, see below). Cross-border transfer to these processors needs CNDP authorisation or a
recognised safeguard (Law 09-08, articles 43–44).

| Data | Where it lives | Purpose | Proposed legal basis | Retention | Who can access |
| --- | --- | --- | --- | --- | --- |
| Account email | `auth.users.email` (Supabase Auth) | Sign-in, account recovery, status emails | Performance of the service requested by the user | Until account deletion (proposed: also after 24 months of inactivity, with a warning email) | The user; admins through the user-management page; Supabase operators |
| Password hash | `auth.users.encrypted_password` | Sign-in | Same | Until deletion | Nobody through the app (bcrypt, never returned) |
| Display name | `profiles.display_name` | Lets staff address the citizen | Consent (optional field) | Until deletion | The user; admins; agents only for reporters of their department (see ADR 0005) |
| Preferred language | `profiles.preferred_locale` | Interface and email language | Performance | Until deletion | The user; staff |
| Email preference | `profiles.email_notifications` (on by default, see owner checklist) | Respect the opt-out | Legal obligation (honouring objection) | Until deletion | The user; admins |
| Role and department | `profiles.role`, `profiles.department_id` | Access control for staff | Performance / public task | Until deletion; changes kept in the audit log | Admins |
| Report description and address | `reports.description`, `reports.address` | Handle the problem | Public task | Kept as a public-service record; unlinked from the person on account deletion | The reporter; staff of the responsible department; never public |
| Exact location | `reports.lat`, `reports.lng`, `reports.location` | Send crews to the right place | Public task | Same as the report | The reporter; responsible staff. The public sees a 15–35 m jittered point |
| Photos | Storage bucket `report-images`, `report_images` | Show the problem | Public task | Same as the report | Reporter, responsible staff; the public for public, non-rejected reports. EXIF/GPS removed before upload |
| Photo capture time | Storage object metadata `captured_at` | Help staff judge freshness | Public task | Same as the photo | Responsible staff |
| Status history notes | `status_history.note` | Explain decisions | Public task | Same as the report | Reporter for non-internal notes; staff for all |
| New-report alert | Telegram chat set by `TELEGRAM_CHAT_ID` (function `telegram-report-notify`, database webhook `balagh-telegram-reports`) | Tell staff a report arrived | Public task (to confirm) | Telegram keeps messages until deleted in the chat | Every member of the Telegram chat. Contains reference, category, description, address, **exact coordinates** (Google Maps link) and photos (10-minute signed links) |
| Author of a status change | `status_history.changed_by` | Accountability | Public task | Same as the report; set to null on account deletion | Staff |
| Notification records | `private.notification_outbox` (report, recipient id, state, error code; never the email content or address) | Deliver, retry and cap status emails (5 per report per 24 h) | Performance | 90 days (purged when new emails are queued) | Database owner and the `notify-status` function only; listed in the data export |
| Contact form message | Not stored by Balagh; forwarded by email | Answer the question | Consent | Mailbox retention (proposed: 12 months) | Recipients of the contact mailbox |
| Contact form rate-limit key | `private.contact_rate_limits` (salted SHA-256 of the IP) | Prevent spam | Legitimate interest | 24 hours | Database owner only |
| Security audit log | `private.security_audit_logs` (IP, user agent, user id, event) | Detect and investigate abuse | Legitimate interest / security obligation (article 23) | 400 days by default, minimum 90 | Database owner only |
| Staff user directory | `public.admin_list_users()` reads email, display name, role, department, last sign-in and whether MFA is enrolled | Manage staff access | Legitimate interest / security obligation | Not stored; read on demand | Admins only (audited role changes) |
| Report CSV export | `public.staff_export_reports()`: reference, status, category, department, area, public flag, photo count, dates. No names, emails, descriptions, addresses, coordinates or photos | Statistics and service planning | Performance / public task | Not stored by Balagh; staff delete their copy after use (`docs/staff-guide.md`) | Staff, scoped to their department; each export audited |
| Abuse scores | `private.abuse_scores` (`ip:` / `user:` keys) | Automatic responses to attacks | Legitimate interest | Reset after 24 hours of inactivity | Database owner only |
| Auth sessions and refresh tokens | `auth.sessions`, `auth.refresh_tokens` | Keep the user signed in | Performance | Until sign-out or expiry | Supabase Auth |
| Auth and API logs | Supabase logs (IP, user agent, path) | Operations and security | Legitimate interest | Supabase plan retention (1–90 days) | Project owners in the dashboard |
| MFA factors | `auth.mfa_factors` | Two-step verification for staff | Security obligation | Until removed | The staff member; Supabase Auth |
| Error reports | Sentry (scrubbed: no email, coordinates, photos or request bodies) | Fix bugs | Legitimate interest | Sentry plan retention (proposed: 30 days) | Developers with Sentry access |
| Browser storage | `localStorage`: `balagh.theme`, `balagh.lang`, `balagh.help.report`; `sessionStorage`: `balagh.intro`; Supabase session `sb-<project>-auth-token` | Remember preferences and keep the session | Strictly necessary / consent for preferences | Until cleared by the user or sign-out | The user's browser only |
| Hosting and CDN logs | Vercel / Cloudflare (IP, user agent) | Delivery and security | Legitimate interest | Provider retention | Project owners |

## Rights handling

- Access and portability: `/settings` → "Download my data" (JSON of the profile, own reports,
  photo list and the citizen-visible timeline). Implemented by `public.export_my_data()`.
- Deletion: `/settings` → "Delete my account" (Edge Function `delete-account`). Public reports are
  kept, the link to the person is removed (`reporter_id`, `changed_by` and storage `owner` set to
  null) and the auth user is deleted.
- Rectification: display name and language are editable by the user; anything else on request.
- Objection to emails: `/settings` toggle or the one-click unsubscribe link in each status email.

## Never collected or logged

Names, emails, phone numbers, exact coordinates and photos never go to analytics, error tracking,
security alerts or email bodies other than the recipient's own address.
