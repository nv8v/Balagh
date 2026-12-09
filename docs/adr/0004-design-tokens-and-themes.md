# ADR 0004: Design tokens and the light / dark / device theme

- Status: Accepted (records the existing design)
- Date: 2026-12-09

## Context

The interface must meet WCAG 2.2 AA in both light and dark modes and in every script. An earlier brief
mentioned a palette switcher (`balagh.palette`); the app never had one.

## Decision

- Colours, spacing, radii and type are **semantic tokens** (`--color-bg`, `--color-primary`, …) in
  `src/styles/app.css`, exposed to Tailwind 4. Components use tokens, never raw colours or
  Tailwind's default palette (`tests/design/guardrails.test.ts`, `tests/design/tokens.test.ts`).
- One palette, two themes: **Aïn Diab Light** and **Aïn Diab Dark** (`[data-theme="dark"]` overrides the
  same tokens). The preference is `system` (follows the device), `light` or `dark`, stored as
  `balagh.theme` (`src/theme/theme.ts`).
- No palette switcher. Adding one would multiply the contrast pairs to verify for little benefit.
- Motion respects `prefers-reduced-motion`. Status colours are always paired with text or an icon.
- `/dev/design-system` (development builds only) shows every token and component; `docs/design-system.md`
  explains the rules.

## Consequences

- A new colour starts as a token with its light and dark values and a contrast check.
- The privacy policy and settings describe only the theme setting that exists.
