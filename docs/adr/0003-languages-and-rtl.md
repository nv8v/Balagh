# ADR 0003: Seven languages, ICU messages and right-to-left layout

- Status: Accepted (records the existing design)
- Date: 2026-12-09

## Context

Residents of Casablanca read French, Modern Standard Arabic, Darija and Tamazight (Tifinagh); visitors
and partners use English, Spanish and German. Arabic and Darija are right-to-left.

## Decision

- Languages: `fr` (default), `ar`, `ary`, `zgh`, `en`, `es`, `de` (`src/i18n/languages.ts`).
- i18next with **ICU message format** for plurals and variables. Every key exists in all seven
  catalogues; `scripts/check-i18n.ts` fails the build on a missing key or a placeholder mismatch.
- French is bundled; the other catalogues load on demand, so each visitor downloads one language
  (bundle budget: `perf-budget.json`).
- The chosen language is kept in `localStorage` (`balagh.lang`) and in the account profile; emails use
  the profile language.
- Layout uses **logical CSS properties only** (`ms-`, `pe-`, `start-`); `dir` and `lang` are set on
  `<html>`; directional icons flip in RTL. A guardrail test rejects untranslated text in JSX.
- Reference data (categories, departments) stores labels as JSON; the database requires `fr`, `ar`,
  `ary` and `en`, others fall back (`labelFallback`).
- Fonts for Latin, Arabic and Tifinagh are self-hosted; `scripts/check-fonts.ts` fails the build if
  one is missing.

## Consequences

- Every user-facing change touches seven catalogues. Darija and Tamazight need native review before
  release (owner checklist).
- Machine-assisted translations are drafts, marked as such in pull requests.
