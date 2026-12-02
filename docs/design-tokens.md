# Design tokens — "Atlantic Civic"

Brand palette: Primary `#087E8B`, Secondary `#13A6A0`, Mint `#D9F0EB`, Sand `#F2E8D5`, Navy `#172B3A`.

Tokens are CSS variables defined once in `src/styles/app.css`: light values in the
Tailwind v4 `@theme` block (which is the Tailwind configuration and generates utilities
such as `bg-surface` or `text-text-muted`), dark values under `[data-theme="dark"]`.
Tailwind's default palette is removed, so components can only use semantic tokens.
`tests/design/tokens.test.ts` recomputes every ratio below on each test run.

## Adjustments to the raw palette

| Raw pairing | Ratio | Decision |
|---|---|---|
| Primary `#087E8B` with white text | 4.81 | Kept for primary buttons (passes AA). |
| Secondary `#13A6A0` on white | 3.00 | Fails for text: used only for non-text UI (chart bars). |
| Primary on Mint `#D9F0EB` | 4.03 | Fails: text on Mint uses darker `#076C77` (5.15). |
| Primary on Sand `#F2E8D5` | 3.96 | Fails: text on Sand uses Navy or `#4B5B66`. |
| Dark theme primary | — | Lighter teal `#2BC0B8` with navy text (7.70); raw primary is too dark on navy. |

## Measured ratios (WCAG AA: 4.5 text, 3.0 UI)

| Use | Tokens | Light | Ratio | Dark | Ratio |
|---|---|---|---|---|---|
| Body text | `--color-text` on `--color-bg` | `#172b3a` / `#fbf9f4` | 13.83 | `#f4efe6` / `#0e1c26` | 15.12 |
| Text on surface | `--color-text` on `--color-surface` | `#172b3a` / `#ffffff` | 14.55 | `#f4efe6` / `#172b3a` | 12.71 |
| Text on muted surface (Sand) | `--color-text` on `--color-surface-muted` | `#172b3a` / `#f2e8d5` | 11.97 | `#f4efe6` / `#1f3647` | 10.93 |
| Muted text | `--color-text-muted` on `--color-bg` | `#4b5b66` / `#fbf9f4` | 6.68 | `#a9b7c0` / `#0e1c26` | 8.43 |
| Muted text on surface | `--color-text-muted` on `--color-surface` | `#4b5b66` / `#ffffff` | 7.03 | `#a9b7c0` / `#172b3a` | 7.08 |
| Muted text on muted surface | `--color-text-muted` on `--color-surface-muted` | `#4b5b66` / `#f2e8d5` | 5.78 | `#a9b7c0` / `#1f3647` | 6.10 |
| Primary button | `--color-on-primary` on `--color-primary` | `#ffffff` / `#087e8b` | 4.81 | `#0e1c26` / `#2bc0b8` | 7.70 |
| Primary button (hover) | `--color-on-primary` on `--color-primary-hover` | `#ffffff` / `#066973` | 6.41 | `#0e1c26` / `#4fd0c9` | 9.23 |
| Primary as text | `--color-primary` on `--color-surface` | `#087e8b` / `#ffffff` | 4.81 | `#2bc0b8` / `#172b3a` | 6.47 |
| Accent (Mint) chip | `--color-on-accent` on `--color-accent` | `#076c77` / `#d9f0eb` | 5.15 | `#d9f0eb` / `#123b40` | 10.21 |
| Link | `--color-link` on `--color-bg` | `#07707c` / `#fbf9f4` | 5.52 | `#2bc0b8` / `#0e1c26` | 7.70 |
| Success | `--color-success` on `--color-success-bg` | `#1b6233` / `#e1f2e4` | 6.34 | `#8ed4a8` / `#12321e` | 8.08 |
| Warning | `--color-warning` on `--color-warning-bg` | `#7a4b00` / `#fbefd5` | 6.50 | `#f2c66d` / `#3a2c0e` | 8.45 |
| Danger | `--color-danger` on `--color-danger-bg` | `#a3271f` / `#fbe4e2` | 6.03 | `#f4a7a1` / `#3d1a1a` | 8.00 |
| Info | `--color-info` on `--color-info-bg` | `#1f4e79` / `#e3eef6` | 7.35 | `#a9d1f5` / `#173552` | 7.87 |
| Status: submitted | `--color-status-submitted` on `--color-status-submitted-bg` | `#3b4a55` / `#eef1f3` | 8.06 | `#c9d4dc` / `#24384a` | 8.01 |
| Status: under review | `--color-status-under-review` on `--color-status-under-review-bg` | `#1f4e79` / `#e3eef6` | 7.35 | `#a9d1f5` / `#173552` | 7.87 |
| Status: accepted | `--color-status-accepted` on `--color-status-accepted-bg` | `#076c77` / `#d9f0eb` | 5.15 | `#9fe3da` / `#123b40` | 8.39 |
| Status: in progress | `--color-status-in-progress` on `--color-status-in-progress-bg` | `#7a4b00` / `#fbefd5` | 6.50 | `#f2c66d` / `#3a2c0e` | 8.45 |
| Status: resolved | `--color-status-resolved` on `--color-status-resolved-bg` | `#1b6233` / `#e1f2e4` | 6.34 | `#8ed4a8` / `#12321e` | 8.08 |
| Status: rejected | `--color-status-rejected` on `--color-status-rejected-bg` | `#a3271f` / `#fbe4e2` | 6.03 | `#f4a7a1` / `#3d1a1a` | 8.00 |
| UI: strong border | `--color-border-strong` on `--color-surface` | `#7a8791` / `#ffffff` | 3.68 | `#64798a` / `#172b3a` | 3.22 |
| UI: focus ring | `--color-focus` on `--color-surface` | `#0b8f8a` / `#ffffff` | 3.95 | `#2bc0b8` / `#172b3a` | 6.47 |
| UI: secondary (charts) | `--color-secondary` on `--color-surface` | `#13a6a0` / `#ffffff` | 3.00 | `#13a6a0` / `#172b3a` | 4.84 |
## Theme behaviour

- Preference: `system` (default), `light` or `dark`, stored in `localStorage` under `balagh.theme`.
- An inline script in `index.html` applies the theme (and saved language direction) before first paint, so there is no flash of the wrong theme.
- `prefers-reduced-motion` disables transitions and animations globally.

## Scales

- Type: Tailwind's default scale; Arabic-script pages use a 106.25 % root size and 1.8 line height for legibility. Fonts are self-hosted (IBM Plex Sans + IBM Plex Sans Arabic) with system fallbacks.
- Spacing: Tailwind's 0.25 rem scale; page container `container-page` (max 72 rem, 1–1.5 rem gutters).
- Touch targets: interactive controls are at least 44 px high (`min-h-11`).
