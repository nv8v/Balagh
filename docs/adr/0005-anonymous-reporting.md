# ADR 0005: Anonymous reporting

- Status: **Proposed — waiting for the owner's choice. Nothing is implemented.**
- Date: 2026-12-09
- Deciders: project owner, with the commune's data-protection contact

## Context

The landing page promises "Anonymous in public". The database requires an account to report:
`reports` grants `insert` only to `authenticated`, the insert policy checks
`reporter_id = auth.uid()`, and `prepare_report()` rate-limits per account (3 per 10 minutes,
10 per 24 hours). `reporter_id` is already nullable (`on delete set null`), so a report without a
person is valid in the schema.

Today the reporter's identity is hidden from the public (the public feed returns no reporter, no
description and jittered coordinates), but agents and admins can read the reporter's display name
through `profiles` (scoped to their department since the security hardening).

## Options

### (a) Anonymous reports without an account

A visitor sends a report with no account. An Edge Function (or a `security definer` RPC callable by
`anon`) verifies a Turnstile token, applies a rate limit keyed on a salted hash of the IP address
(for example 2 per hour and 5 per day per hash), and inserts the report with `reporter_id = null`.

- Abuse risks: highest. No identity to ban; IP hashes are weak (mobile carrier NAT shares IPs, VPNs
  rotate them). Spam, fake reports, insults and personal data about third parties become cheaper.
  CAPTCHA farms bypass Turnstile at low cost. Staff moderation load rises.
- Privacy risks: lowest for the reporter (no email stored). The IP hash is still personal data under
  Law 09-08 if it can be linked back; it needs a rotating salt and short retention. The reporter
  cannot follow progress or receive emails unless a separate tracking code is issued.
- Cost: new insert path, Turnstile secret on the server, tracking code design, extra moderation.

### (b) Account-based reports, identity hidden from the public and from agents

Keep accounts. Hide the reporter from agents too: agents see a pseudonymous label ("Reporter")
instead of the display name; only admins (or nobody, through the UI) can resolve it, for example to
handle abuse. Implemented by removing agents' read access to citizen profiles (`can_read_profile`)
and by exposing only `reporter_is_me`-style booleans in report queries.

- Abuse risks: low. Account-level rate limits, bans and the existing audit trail keep working.
- Privacy risks: low. The email is held only by Supabase Auth; agents no longer see names. Admins
  still can, which must be stated in the privacy policy. A data breach still exposes emails.
- Cost: small. One additive migration, a UI change in the history timeline, RLS tests.

### (c) Keep the current design and change the landing copy

Keep accounts and the current visibility rules; replace "Anonymous in public" with wording such as
"Your name is never public".

- Abuse risks: lowest change, same as today.
- Privacy risks: unchanged; agents of the responsible department see the display name.
- Cost: copy change in seven languages only.

## Recommendation

**Option (b).** It matches the promise most citizens read into "anonymous" (no one handling the
report knows who sent it) without giving up the account-level abuse controls that protect staff
time. Option (a) can be revisited later for a single category (for example "urgent hazard") once
moderation capacity and a tracking-code design exist.

## Decision

_To be filled in by the owner: (a), (b) or (c), with the date._

If (a) is chosen, the implementation must be an additive migration with RLS tests for: anonymous
insert allowed through the controlled path only, anonymous read of the inserted row denied, the
rate limit enforced, and no IP address stored in plain text.
