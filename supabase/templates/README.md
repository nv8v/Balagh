# Auth email templates

Supabase Auth sends these emails: sign-up confirmation, magic link, password reset, email change, reauthentication code and staff invitation. Each file covers all seven interface languages. It picks the language from the user metadata `preferred_locale` and falls back to French.

- `preferred_locale` is set at sign-up. `AuthProvider` updates it whenever a signed-in person changes language.
- Do not edit the `.html` files by hand. Change `scripts/auth-email-templates.ts`, then run `npm run email-templates`. `tests/content/auth-email-templates.test.ts` fails while the files are out of date.
- Subjects are static (French and Arabic) because Supabase does not translate them per user. They live in `supabase/config.toml` and in `authEmailSubjects`.
- The emails contain only the action link (or code), the privacy link and a link to the email preferences in Settings. They contain no name, no report data and no tracking pixel.

## Applying them

- **Local stack:** `supabase start` reads `config.toml` (`[auth.email.template.*]`).
- **Hosted project:** paste each subject and file into Dashboard › Authentication › Email Templates. This is in the owner checklist.
- Before going live, send one email of each type to a test account in two languages, one of them right-to-left, from staging. Go templates cannot be rendered in CI here.

Custom SMTP must be configured before raising `auth.rate_limit.email_sent` (the built-in mailer allows 2 emails per hour).
