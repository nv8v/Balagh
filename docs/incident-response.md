# Incident response

Languages: **English** (reference) · [Français](incident-response/fr.md) · [العربية](incident-response/ar.md) ·
[الدارجة](incident-response/ary.md) · [ⵜⴰⵎⴰⵣⵉⵖⵜ](incident-response/zgh.md) · [Español](incident-response/es.md) ·
[Deutsch](incident-response/de.md)

If the versions differ, this English text applies. The legal steps (who must be notified, and when)
are decided by the owner with the commune's data-protection contact and lawyer; this document does not
make that decision.

## 1. What counts as an incident

| Level | Examples | Respond within |
| --- | --- | --- |
| **SEV-1** | Personal data exposed or possibly exposed (reporter names, emails, exact locations, photos); an attacker with staff or admin access; the service-role key leaked; the site serving content we did not publish. | Immediately, day or night |
| **SEV-2** | Citizens cannot report or sign in; the public map is down; status emails sent to the wrong people; a honeytoken alert. | 1 hour |
| **SEV-3** | One feature broken with a workaround; slow pages; emails delayed. | Next working day |

When unsure, choose the higher level.

## 2. Roles

- **Incident lead**: the first maintainer who confirms the incident. Decides, coordinates, keeps the log.
- **Owner**: informed at once for SEV-1 and SEV-2. Decides on public communication and on notifying the
  authorities and affected people.
- **Data-protection contact** of the commune: informed at once for any SEV-1 involving personal data.

Contacts are in the owner checklist, not in this repository.

## 3. First 30 minutes

1. **Open a log**: a private document with times (UTC), what was seen, what was done, by whom.
2. **Contain without destroying evidence**:
   - Leaked key or secret: rotate it (`docs/runbook.md`, "Rotating secrets").
   - Compromised staff account: Dashboard → Authentication → the user → **Ban**; then remove the role
     with `public.admin_set_role` (keep the audit trail).
   - Abuse from addresses: set `SECURITY_RESPONDER_MODE=enforce` or block in Cloudflare.
   - Bad deploy: roll back the site (`docs/runbook.md`).
   - Emails going wrong: pause them (`update private.notification_settings set webhook_url = null;`).
   - Do **not** delete logs, rows, accounts or storage objects; do not restore a backup yet.
3. **Preserve evidence**: export the relevant Postgres, Auth and Edge Function logs and
   `private.security_audit_logs` for the time window. Store them only in the private incident folder.
4. **Assess**: what data, how many people, since when, is it still happening?
5. **Inform** the owner (and the data-protection contact for personal data) with facts only.

## 4. Personal-data incidents

- Work out which categories of data and which people are affected, using `docs/data-inventory.md`.
- The owner, with the data-protection contact and the lawyer, decides whether and when to notify the
  CNDP (Law 09-08) and the people affected, and what to say. Record the decision and its reasons in the
  log, including a decision not to notify.
- Never put personal data in chat channels, tickets, error tracking or this repository while
  investigating. Refer to people by report reference or account id.

## 5. Communication

- Status page or site banner: only what users need (what does not work, what to do, when we will update).
- Do not speculate on causes, attackers or numbers before they are confirmed.
- Template: "Since [time], [feature] is unavailable. Your reports are safe / We are checking whether
  [data] was affected. Next update at [time]."

## 6. Recovery and closing

1. Fix the cause with a normal reviewed change (migration, function, deploy). Restore a backup only if
   data was lost or damaged, and only on the owner's decision.
2. Watch uptime, error tracking and security alerts for 24 hours.
3. Within five working days, write a blameless review: timeline, impact, cause, what worked, actions
   with owners and dates. Add a test or check that would have caught it.
4. Update this document and the runbook if a step was missing or wrong.
