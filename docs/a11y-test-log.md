# Screen-reader test plan and log

Target: WCAG 2.2 AA, operable by keyboard alone, with reduced motion respected and full right-to-left support for
Arabic (`ar`) and Darija (`ary`). Automated checks cover structure and contrast; **only people using real assistive
technology can confirm the experience**. Run this plan before each public release and after any change to forms,
dialogs, navigation or the map.

## Set-up

| Combination | Why |
| --- | --- |
| NVDA (latest) + Firefox, Windows | Most used free screen reader |
| JAWS + Chrome, Windows | Common in administrations (staff side) |
| VoiceOver + Safari, macOS | Desktop Apple |
| VoiceOver + Safari, iOS | Most citizens report from a phone |
| TalkBack + Chrome, Android | Most citizens in Morocco use Android |
| Keyboard only, no screen reader, Chrome | Motor impairments, power users |
| 200 % zoom and 320 px width (reflow) | Low vision |
| OS "reduce motion" on | Vestibular disorders |

Use a **staging** project and the fake accounts from `supabase/seed/staging.sql`. Never test with real citizens' data.

Test each flow in **French**, **Arabic** and **Tamazight** (Tifinagh); Darija, English, Spanish and German when time
allows. Switch language from the header or with `?lang=<code>`.

## Flows and expected results

| ID | Flow | Expected |
| --- | --- | --- |
| SR-01 | Landing page, skip link | "Skip to content" is the first Tab stop and moves focus to the main region. Landmarks: banner, navigation, main, contentinfo. Page language is announced correctly (`lang` on `<html>`). |
| SR-02 | Sign in / create account | Every field has a spoken label; errors are announced when submitting and are linked to the field; password rules are read before typing. |
| SR-03 | Submit a report: category, description | Categories are a radio group with a name; the character count is announced politely, not on every key. |
| SR-04 | Submit a report: location | The map has a text alternative: arrondissement select and the "use my position" button. Location permission is requested only after the button is pressed. Pin can be moved with the keyboard. |
| SR-05 | Submit a report: photos | Camera / file buttons are labelled; each added photo is announced with its number and a remove button. |
| SR-06 | Submit a report: review and send | Success announces the reference; focus moves to the success heading. |
| SR-07 | Help card | Read before the form; "hide" moves focus to the page heading; can be shown again from Settings. |
| SR-08 | My reports and detail | List items read reference, category, status (as text, not colour) and date. The timeline reads as an ordered list. |
| SR-09 | Public map | The list alternative is reachable and reads the same reports as the markers. Filters announce the result count. |
| SR-10 | Settings: notifications, export, deletion | The email switch announces its state; export announces completion; the delete dialog traps focus, Escape cancels, focus returns to the trigger. |
| SR-11 | Contact form | Labels, hints and errors read; success is announced in a status region. |
| SR-12 | Unsubscribe page | Nothing changes before the button is pressed; the result is announced. |
| SR-13 | Staff: reports list, filters, detail, status change | Table has a caption and column headers; changing status reads the allowed next steps; rejection without a reason is refused with a linked error. |
| SR-14 | Admin: users and roles | Each "Change role" button includes the email; the dialog reads role options with their descriptions; the last-admin error is read as an alert. |
| SR-15 | Admin: departments and categories | Each name field is announced in its own language (`lang` attribute) and direction; missing translations are read as text. |
| SR-16 | Admin: bulk assignment and export | Row checkboxes are named with the report reference; the selected count is announced; the export result is announced. |
| SR-17 | Reduced motion | With OS reduce-motion on, no slide, fade or map fly animations play. |
| SR-18 | Zoom 200 % / 320 px | No horizontal scrolling except data tables; nothing is cut off; the header menu remains usable. |

## Automated evidence (run on every commit)

| Check | Where | Result at this commit |
| --- | --- | --- |
| Text and UI contrast, light and dark | `tests/design/tokens.test.ts` | Pass |
| No hard-coded colours, no physical (non-RTL) spacing, directional icons mirrored, no untranslated JSX text | `tests/design/guardrails.test.ts` | Pass |
| Accessible names and roles for help card, settings, unsubscribe, sign-out, report flow, admin pages | `tests/**/*.test.tsx` (Testing Library role queries) | Pass |
| Every catalogue has every key in 7 languages | `scripts/check-i18n.ts` (prebuild) | Pass (602 keys) |
| Latin, Arabic and Tifinagh fonts present in the production build | `scripts/check-fonts.ts` (postbuild) | Pass |
| Tifinagh renders with the bundled face | Manual check in Chromium on `/dev/design-system?lang=zgh` (`document.fonts.check` true) | Pass, 2026-12-09 |
| Map list on `/map`: selection synced with the map, `aria-current`, Escape returns focus to the list entry | `tests/map/public-map-list.test.tsx` | Pass |
| Map without WebGL shows a translated notice and the list; reduced motion makes camera moves instant | `tests/map/fallback.test.tsx` | Pass |
| Map pins and labels contrast against the ground, light and dark | `tests/map/palette.test.ts` | Pass |
| axe-core 4.14 (WCAG 2.0–2.2 A/AA) on `/` (fr, light) and `/dev/design-system` with both maps (ary RTL, light and dark) | Manual run in Chromium | Pass, 0 violations, 2026-12-10 |
| No map canvas and no map engine or tile request on `/` | Manual run in Chromium; `check-bundle-budget` fails if the map chunk is preloaded | Pass, 2026-12-10 |

## Manual log

Fill one row per flow, per combination. Result: **Pass**, **Fail** (open an issue and link it) or **N/A**.

| Date | Tester | Combination | Language | Flows | Result | Issues |
| --- | --- | --- | --- | --- | --- | --- |
| — | — | NVDA + Firefox | fr, ar, zgh | SR-01 – SR-18 | Not run yet | — |
| — | — | VoiceOver iOS | fr, ar | SR-01 – SR-12 | Not run yet | — |
| — | — | TalkBack | fr, ar | SR-01 – SR-12 | Not run yet | — |
| — | — | VoiceOver macOS | fr, ar | SR-13 – SR-16 | Not run yet | — |
| — | — | Keyboard only | fr, ar | SR-01 – SR-18 | Not run yet | — |

Manual screen-reader runs need human testers and real devices; they are listed in `docs/owner-checklist.md`
(Accessibility). Known limitation to verify: Noto Sans Tifinagh has one weight, so bold Tamazight text is
synthesised by the browser.
