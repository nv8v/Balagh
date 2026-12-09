# Design system

The living reference is the development-only page **`/dev/design-system`** (`npm run dev`, then open
`http://localhost:5173/dev/design-system`). It is registered only when `import.meta.env.DEV` is true, so it is not
in the production bundle. Add `?lang=ar`, `?lang=ary` or `?lang=zgh` to check right-to-left layout, Darija and
Tifinagh.

## Tokens

All colours are semantic tokens defined in `src/styles/app.css` (`@theme` for light, `[data-theme="dark"]` for dark).
Tailwind's default palette is removed, so only token utilities exist (`bg-surface`, `text-text-muted`,
`border-border`, `bg-primary text-on-primary`, …).

- **Never** write hex, `rgb()` or Tailwind palette classes in components. `tests/design/guardrails.test.ts` fails
  the build if you do.
- Contrast for every text/background pair, in both themes, is checked by `tests/design/tokens.test.ts`
  (4.5:1 for text pairs, 3:1 for UI pairs such as form borders and the focus ring).
- Pair a background with its `on-*` token (`bg-primary` + `text-on-primary`, `bg-accent` + `text-on-accent`,
  `bg-band` + `text-on-band`).

## Status colours

Each report status has a text colour and a background (`text-status-<status>` on `bg-status-<status>-bg`). The hue
is the same in light and dark mode so the meaning never changes. `StatusBadge` always shows a dot **and** the
translated label; never convey a status by colour alone (WCAG 1.4.1).

| Status | Meaning for citizens |
| --- | --- |
| submitted | Received, not yet looked at |
| under_review | A department is checking it |
| accepted | Confirmed, waiting for work |
| in_progress | Work has started |
| resolved | Fixed |
| rejected | Not handled, with a reason |

## Typography and scripts

- Body and headings: IBM Plex Sans (Latin), IBM Plex Sans Arabic, Noto Sans Tifinagh, then the system font. All are
  self-hosted through `@fontsource`; there are no third-party font requests.
- `npm run build` runs `scripts/check-fonts.ts` afterwards: it fails if the Latin, Arabic or Tifinagh face, or one of
  its files, is missing from `dist/`.
- Noto Sans Tifinagh has a single weight (400). Bold Tamazight text is synthesised by the browser; keep Tifinagh
  headings short.
- Arabic script is never letter-spaced or upper-cased (it breaks joining); `:root[dir="rtl"]` resets heading and
  label tracking and uses the body font for labels.
- Text that mixes directions (emails, references, codes) gets `dir="ltr"` or `<bdi>`.

## Right-to-left

- Use logical utilities only: `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`/`text-end`,
  `border-s`/`border-e`, `rounded-s-*`. Physical `ml-`, `pr-`, `left-`, `text-right` are rejected by the guardrails.
- Directional icons (`ArrowLeft`, `ArrowRight`, `ChevronLeft`, `ChevronRight`, `Send`, `LogIn`, `LogOut`) must carry
  `rtl:-scale-x-100`. Non-directional icons (search, camera, map pin) are never mirrored.
- Animations that move sideways use `--dir-sign` so they slide from the reading start.

## Icons

- [Lucide](https://lucide.dev) only, always `aria-hidden` next to visible text. An icon-only button needs an
  `sr-only` label from the catalogues.
- Category icons come from the registry in `src/features/reports-ui/CategoryIcon.tsx`; administrators choose from
  that list. Add a new icon there first.

## Components

| Component | File | Notes |
| --- | --- | --- |
| Button / ButtonLink | `src/shared/ui/Button.tsx` | Variants primary, secondary, ghost, danger; sizes sm, md (44 px target), lg. Defaults to `type="button"`. |
| Field, Input, Select, Textarea | `src/shared/ui/Field.tsx` | The label is always visible. Pass `aria-describedby` for the hint (`<id>-hint`) and error (`<id>-error`); errors have an icon and text. |
| Alert | `src/shared/ui/Alert.tsx` | `danger` is `role="alert"`; others are `role="status"`. |
| Dialog | `src/shared/ui/Dialog.tsx` | Native `<dialog>` with `showModal()`: focus trap, Escape and inert background come from the browser. |
| Toast | `src/shared/ui/Toast.tsx` | Polite live region; never the only place an error is shown. |
| Loading, Error, Empty states | `src/shared/ui/States.tsx` | Error state never shows technical details. |
| StatusBadge, CategoryIcon | `src/features/reports-ui/` | See above. |

## Focus and motion

- Every interactive element shows a 3 px `--color-focus` outline on `:focus-visible`. Do not remove it.
- Pointer targets are at least 44 × 44 px (`min-h-11`, `size-11`).
- Motion lasts 150–600 ms and is neutralised by `prefers-reduced-motion: reduce` (global rule in `app.css`, plus
  checks in `IntroSplash`, `LandingPage` and `src/theme/theme.ts`).
- A "Skip to content" link is the first focusable element on every page.
