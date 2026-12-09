# Staff guide

For agents and administrators who handle reports in Balagh. Everything here is enforced by the database; the
interface only makes it easier. If the app refuses an action, the rule below is the reason — ask an administrator
rather than looking for a way around it.

## Roles

| Role | Can do |
| --- | --- |
| Citizen | Report problems, follow their own reports, export or delete their account. |
| Agent | Everything a citizen can, plus handle the reports of **one** department. |
| Administrator | All departments, user roles, departments and categories, bulk assignment, CSV export. |

- Roles change only on **Users** (`/admin/users`). Every change is recorded in the audit log with the admin who made it.
- The last administrator cannot be removed or demoted. Promote a second administrator first.
- Agents must have a department. Moving an agent to another department is a role change and is audited.
- Staff cannot delete their own account from Settings; an administrator demotes them first.

## Signing in

- Use your own account. Never share a session or a password.
- Use two-step verification (an authenticator app). Once you have enrolled a factor, every staff page asks for the
  code. When the owner switches on `staff_mfa_required`, staff without a factor are asked to enrol before they can
  open any staff page. Administrators should enrol even before that switch is on.
- Sign out on shared computers. A session left open is your responsibility.

## Working a report

Statuses only move forward:

```
submitted → under_review → accepted → in_progress → resolved
submitted / under_review → rejected
```

- **Rejecting** needs a reason. The reason is sent to the reporter, so write it for them, in plain language.
- **Notes** are either *public* (the reporter sees them in the app and in the status email) or *internal* (staff
  only). When in doubt, use internal.
- **Reassigning** to another department removes the report from your list. Use it when the report is not yours, not to
  park work.
- **Hiding from the public map** (the "public" switch) keeps the report for staff and the reporter but removes it, and
  its photos, from the map and the public pages.

## Public-data rules

The public map is open to anyone, without an account. It shows only:

- the category, status, arrondissement and date;
- a location moved 15 to 35 metres from the real point (staff and the reporter see the exact point);
- the photos, for reports that are public and not rejected.

It never shows the reporter's name, email, phone, the description, the address or internal notes.

Your duties:

1. **Hide** a report from the public map when a photo shows a face, a licence plate, the inside of a home, a document
   or anything else that identifies a person. Then add an internal note saying why.
2. **Never copy** personal data (names, phone numbers, emails, exact addresses of private homes, ID numbers) into a
   public note or a rejection reason. Refer to "the reporter" instead.
3. **Never contact** a reporter outside Balagh using details from a report. Use public notes; the reporter is told by
   email if they have notifications on.
4. **Emergencies** are not handled in Balagh. If a report describes danger to life, call 19 (police) or 15 (civil
   protection) yourself, add an internal note, and tell your supervisor.
5. **Do not screenshot** reports with personal data into chats, email or social media.

## Administration

### Users and roles (`/admin/users`)

Search by email or name, filter by role, then **Change role**. The dialog asks for a department when you pick *Agent*.
The database applies the new role to the person's next request; their open pages update after a reload.

### Departments and categories (`/admin/reference`)

- French, Arabic, Darija and English names are required; Tamazight, Spanish and German fall back to French when
  empty. The table shows how many languages are missing.
- The identifier (`roads`, `street-lights`) cannot change after creation. Use lowercase letters, digits and hyphens.
- Category icons come from a fixed list with a preview. A new icon needs a code change in
  `src/features/reports-ui/CategoryIcon.tsx`.
- A department cannot be switched off while agents are assigned to it or an active category sends reports to it.
  Reassign those first.
- Switching off a category hides it from the report form. Existing reports keep it.

### Bulk assignment (`/admin/reports`)

Administrators see a checkbox on each row. Select up to one page (20 reports), choose a department, then **Assign
selected**. Only the department changes; statuses and notes do not. The action is audited with the number of reports.

### CSV export (`/admin/reports`)

**Export CSV** downloads the reports that match the current filters, up to 5,000 rows. It contains references,
statuses, categories, departments, areas, photo counts and dates — **no** names, emails, descriptions, addresses,
coordinates or photos. Each export is audited.

- Store exports on work systems only and delete them when the analysis is done.
- If you need more than 5,000 rows, narrow the filters (for example by month) and export several times.
- Cells that start with `=`, `+`, `-` or `@` are prefixed with `'` so spreadsheets do not run them as formulas.

## Audit and security

- Everything above is written to the audit log. Administrators review it; the security team gets alerts for
  suspicious patterns.
- If you see something wrong — an account you do not recognise, a report you did not change marked as changed, a
  leaked export — tell an administrator at once and follow `docs/incident-response.md`.
- The app will sometimes show a generic error. That is deliberate; the details are in the server logs.
