# TVTime design system

A black-and-white interface with light and dark themes, a little bright colour
for state, and Inter for everything except dates and numbers.

- **Source of truth for values:** `frontend/src/app/styles/variables.css`. This
  file explains them; if the two disagree, the CSS wins and this file gets fixed.
- **Where styles live:** tokens in `variables.css`, shared classes in
  `components.css`, type classes in `typography.css`, the search bar in
  `SearchBar.module.css`.
- **Theme switch:** `[data-theme='dark']` on `<html>`, set by
  `components/ui/ThemeToggle.tsx` (light, dark or system; saved in localStorage).

## Colors

The base is monochrome and never changes. Values are light / dark.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--colors-canvas` | `#ffffff` | `#09090b` | page background |
| `--colors-surface` | `#f7f7f7` | `#18181b` | cards, rows, inputs |
| `--colors-surface-soft` | `#f5f5f5` | `#27272a` | hover fills, skeletons |
| `--colors-hairline` | `#eaeaea` | `#3f3f46` | 1px borders and row dividers |
| `--colors-hairline-soft` | `#f0f0f0` | `#27272a` | quieter dividers |
| `--colors-ink` | `#000000` | `#f4f4f5` | text and icons |
| `--colors-text-muted` | `#555555` | `#a1a1aa` | secondary text (air dates, runtimes) |
| `--colors-primary` / `--colors-on-primary` | black / white | white / black | the main button and its label |
| `--colors-overlay-scrim` | 45% black | 75% black | behind a dialog |
| `--colors-overlay-scrim-strong` | 60% black | 85% black | a dialog on top of a dialog |

### Palette rule (non-negotiable)
- **Black and white is the base palette and never changes.** Canvas, ink, surfaces, hairlines and primary buttons stay monochrome in both themes.
- Any other colour is a **pastel accent**: small highlights, chart marks, badges, focus details. Never a page or card background, never body text.
- Accents are tokens in `frontend/src/app/styles/variables.css` with a light and a dark value, checked for contrast in both themes. Semantic success/error colours are the only non-pastel exceptions.
- `--colors-accent-magenta` is an unused leftover; don't build on it.


### Accent tokens

Pastels, the same in light and dark. Each has an `-ink` partner dark enough to
read on top of it (4.5:1 or better), for the text or icon inside a badge.

| Token | Fill | Ink | Means |
|---|---|---|---|
| `--accent-green` | `#a8e0bf` | `#1f5c3a` | watched, up to date, success |
| `--accent-blue` | `#b0d0f4` | `#244f82` | watching, watchlist, next up |
| `--accent-red` | `#f6b8b8` | `#862c2c` | stopped, danger |
| `--accent-pink` | `#f7b3cb` | `#8e2f55` | favourite |
| `--accent-lilac` | `#cdbdf0` | `#2e2350` | not started, lists |
| `--accent-yellow` | `#fbe39a` | `#6b520b` | add, rewatch |
| `--accent-star` | `#f5c842` | none | rating stars |

`--colors-semantic-success` is the green accent. `--colors-semantic-error` is
the red for error text: `#c24d4d` in light, the red pastel `#f6b8b8` in dark.
`--rating-empty` is the unfilled star.

## Typography

- **Inter** (`--font-sans`) for all UI text. **JetBrains Mono** (`--font-mono`)
  only for eyebrow labels (`.t-eyebrow`). Both are self-hosted through `next/font` in
  `app/layout.tsx` (no request to Google Fonts at runtime).
- Headings are large and light (weight 300 to 400) rather than bold.
- Most sizes have a matching class in `typography.css` (`.t-hero`,
  `.t-display-xl`, `.t-headline`, `.t-eyebrow` and so on). Use the class.

| Token | Size | Use |
|---|---|---|
| `--typography-hero` | 40 to 68px, fluid | dashboard greeting only |
| `--typography-display-xl` | 48px | page titles |
| `--typography-display-lg` | 32px | large headings (`.t-display-lg`) |
| `--typography-display-md` | 26px | medium headings (`.t-display-md`) |
| `--typography-headline` | 20px | section headers, the rating card value |
| `--typography-subhead` / `--typography-body-lg` | 17px | lead text |
| `--typography-body` | 15px | default text |
| `--typography-card-title` | 16px | titles on cards |
| `--typography-body-sm` | 13px | secondary text |
| `--typography-link` / `--typography-button` | 14px | links and buttons |
| `--typography-eyebrow` / `--typography-caption` | 12px | labels above titles, captions |
| `--typography-micro` | 11px | the smallest badges and counts |

## Spacing, radii and sizes

- **Spacing:** `--spacing-xxs` 2px, `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 24,
  `xxl` 32, `section` 32 (between page sections), `hair` 1px.
- **Radii:** one 4px-step scale. `--rounded-xs` 4px (chart bars, tiny badges),
  `sm` 8 (menu items, thumbnails, small controls), `md` 12 (cards, posters,
  inputs, popovers), `lg` 16 (modals), `xl` 20, `pill` and `full` for pills and
  circles. A nested shape uses the next step down from its container.
- **Sizes:** `--control-height` 36px for buttons, tabs and icon buttons;
  `--nav-height` 56px.

## Surfaces, depth and motion

- **Borders first.** Cards and rows sit on `--colors-surface` with a 1px hairline.
- **Shadows are small and few:** `--shadow-sm` on posters and the primary
  button, `--shadow-md` on hover lift, `--shadow-lg` only on floating layers
  (popovers, menus, modals). Dark mode shadows are deeper with a faint light edge.
- **Glass** (`--glass-bg`, `--glass-bg-strong`, `--glass-border`,
  `--glass-highlight`, `--glass-blur`) is only for things that float over
  content: the nav indicator, popovers and menus, the modal card. There is no
  sheen or glint; `--glass-sheen` is a transparent placeholder.
- **Motion:** every transition uses `--duration-fast` (120ms, hovers),
  `--duration-base` (200ms, most things) or `--duration-slow` (320ms, page
  transitions, poster fade-in, rise-in), with `--ease-out` or `--ease-in-out`.
  `--duration-flip` (600ms) is only for the dashboard stat cards turning over.
- **Moving content:** the dashboard has the only looping motion (the Recently watched
  reel and the stat cards' idle wobble). Anything that loops stops on hover
  or focus, has a way to stop it for good, and is off under
  `prefers-reduced-motion` (`hooks/useReducedMotion.ts` for JS, a media query for CSS).
- **Loading:** skeletons shimmer between `--skeleton-base` and `--skeleton-shine`
  (`components/skeletons/Skeletons.tsx` and `app/loading.tsx`), not spinners.

## Icons

`lucide-react` only, outline style, stroke inheriting the text colour. Status
icons on cards come from `components/media/StatusBadge.tsx`; use outline icons
on transparent backgrounds, not filled badges.

## Consistency rules

The app should look, read and behave the same everywhere. Before adding a new
pattern, check whether one of these already covers it.

### One name per thing
- Every state and action name lives in `frontend/src/utils/labels.ts`. Use those
  constants; don't retype the words. Shows: **Watching**, **Up to date**,
  **Not started**, **Stopped**. Movies: **Watched**, **Watchlist**. The full
  TMDB refresh is always **Sync library**.
- Buttons, tabs, menu items and headings use sentence case ("Browse shows",
  "Recently watched"). The playful lowercase voice is for the dashboard greeting,
  empty states and the README only.
- Status colours are the same everywhere: Watching = blue, Up to date / Watched
  = green, Stopped = red, Not started = lilac, Watchlist = blue, favourite = pink.

### Shared building blocks (use these, don't hand-roll)
| Need | Use |
|---|---|
| Any modal or popup panel | `components/ui/Dialog.tsx` (Escape, focus trap, scroll lock, return focus) |
| "Are you sure?" or pick-one questions | `confirmAction` / `chooseAction` from `components/ui/ConfirmDialog.tsx`, never `window.confirm` |
| Undo after a destructive action | `undoToast` from `components/ui/undoToast.tsx`; anything that deletes or removes asks first with `confirmAction`, then still offers undo; undo alone is for side effects like rating that marks watched |
| Dropdowns and action menus | `components/ui/MenuButton.tsx` (`Dropdown` for value pickers) |
| Posters | `components/media/Poster.tsx` (right TMDB size, srcSet, fallback tile) |
| Status icons on cards | `components/media/StatusBadge.tsx` |
| API calls from the browser | `api()` in `utils/api.ts`, then `notifyLibraryUpdated()` after a mutation |
| Dates that are only a day (air dates, release dates) | `utils/dates.ts` (avoids the off-by-one day from UTC parsing) |

### Look
- Style with classes in `components.css` / `typography.css`, not inline
  `style={{}}`. Inline style is only for values computed at runtime (a bar's
  width, a chart colour passed in, a skeleton's placeholder size).
- Sizes, gaps and radii come from the spacing / rounded tokens; colours from
  `--colors-*` and `--accent-*`. No raw hex, rgba or px in components.
- Buttons: `btn btn-primary` for the one main action, `btn-secondary` /
  `btn-outline` for others, `btn-ghost` for quiet inline actions (Rename, Back),
  `btn-danger` only for the destructive choice inside a confirm. Buttons in
  one row share one style and size; less-used actions (Rename, Delete) go in a
  ⋯ `MenuButton` (`btn-icon-only`) rather than a second button style, and a
  destructive menu item adds `menu-item-danger`. Delete always confirms. Filter tabs use
  `pricing-tab`; small actions in the title modal use `chip`.
- Focus: every interactive element shows the global 2px `:focus-visible`
  outline. Don't remove it without a replacement.

### Behaviour
- Escape closes the top-most thing (menu, then dialog). Clicking the scrim
  closes a dialog; a confirm dialog's first focus is Cancel.
- Errors from the API show as a toast with the server's message; a form stays
  open on failure so nothing typed is lost.
- Empty states say what goes there and how to fill it; a filtered empty state
  offers "Clear filters".
- Check light mode, dark mode and a ~390px phone width for every UI change.
