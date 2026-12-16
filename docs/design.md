---
version: 1.0
name: TVTime-design-system
description: "A clean, modern, monochromatic design system with support for both light and dark modes. Typography is driven by the Inter variable font for sans-serif UI elements, and JetBrains Mono for accents and data displays. The UI is built heavily on contrast, rounded edges, and minimalistic borders."

colors:
  primary: "#000000"
  on-primary: "#ffffff"
  canvas: "#ffffff"
  inverse-canvas: "#000000"
  surface: "#f7f7f7"
  surface-soft: "#f5f5f5"
  hairline: "#eaeaea"
  hairline-soft: "#f0f0f0"
  ink: "#000000"
  text-muted: "#555555"
  inverse-ink: "#ffffff"
  semantic-success: "#1ea64a"
  semantic-error: "#ef4444"

  dark_mode:
    primary: "#ffffff"
    on-primary: "#000000"
    canvas: "#09090b"
    surface: "#18181b"
    hairline: "#3f3f46"
    ink: "#f4f4f5"
    text-muted: "#a1a1aa"

typography:
  font-sans: "Inter, system-ui, sans-serif"
  font-mono: "JetBrains Mono, monospace"

  display-xl: 5.375rem
  display-lg: 4rem
  headline: 1.625rem
  subhead: 1.625rem
  card-title: 1.5rem
  body-lg: 1.25rem
  body: 1.125rem
  body-sm: 1rem
  caption: 0.75rem

rounded:
  sm: 6px
  md: 8px
  lg: 24px
  xl: 32px
  pill: 50px
  full: 9999px

spacing:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
---

## Overview

The TVTime self-hosted clone uses a highly functional, monochromatic UI that defaults to black-and-white (`{colors.canvas}` and `{colors.ink}`). Contrast is the primary tool for visual hierarchy. 

**Key Characteristics:**
- Both Light Mode and Dark Mode are supported via CSS variables `[data-theme='dark']`.
- **Inter** is the primary typeface for maximum readability.
- **JetBrains Mono** is used for taxonomy and data points (dates, taxonomy).
- Components feature generous padding and heavily rounded buttons (pills).
- Shadows are avoided in favor of 1px `{colors.hairline}` borders.

## Colors

- **Canvas & Ink:** The foundation. Light mode uses white canvas and black ink. Dark mode uses zinc-950 (`#09090b`) canvas and near-white ink (`#f4f4f5`).
- **Surface:** A slightly offset background color (`#f7f7f7` in light, `#18181b` in dark) used for cards, rows, and input fields.
- **Hairline:** Used for separating rows (e.g. watch history, seasons) and subtle card outlines.

### Palette rule (non-negotiable)
- **Black and white is the base palette and never changes.** Canvas, ink, surfaces, hairlines and primary buttons stay monochrome in both themes.
- Any other colour is a **bright accent**: small highlights, chart marks, badges, dots, one chip. Never a page or card background, never body text. Bright colour works because there is so little of it: if a screen starts to look colourful, there's too much.
- Accents are tokens in `frontend/src/app/styles/variables.css` with a light and a dark value, checked for contrast in both themes. Each accent has an `-ink` partner (black or white) for text or icon strokes on top of it. Dark mode uses a step-lighter value of each, all with black ink. Success is the green accent; error text uses `--colors-semantic-error`.
- `--colors-accent-magenta` is an unused leftover; don't build on it.
- The accents: green (watched, up to date), blue (watching, watchlist, next up), red (stopped, danger), pink (favourite), violet (not started, lists), yellow (add, rewatch), orange (movies in recap charts), star (ratings).

## Typography

- Use `var(--typography-body)` for standard text, `var(--typography-headline)` for section headers. 
- Use the semantic muted color `var(--colors-text-muted)` for secondary info (e.g., episode air dates, runtimes).

## Components & Structure
- **Buttons:** Most primary actions use the pill shape (`var(--rounded-pill)`). Icon buttons use `var(--rounded-full)`.
- **Modals:** Overlays use a scrim `var(--colors-overlay-scrim)` (50% black in light mode, 85% black in dark mode).
- **Icons:** We use `lucide-react` for standard UI iconography. SVG strokes should inherit color or use explicitly defined variables.

## Do's and Don'ts
- **Do** use outline icons with transparent backgrounds for standard statuses (e.g., `<Circle />` and `<CheckCircle2 />` for unwatched/watched).
- **Don't** use hardcoded colors in React components; always use `var(--colors-...)`.
- **Don't** use solid colored backgrounds for library badges, stick to stroke outlines matching the text.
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
  = green, Stopped = red, Not started = violet, Watchlist = blue, favourite = pink.

### Shared building blocks (use these, don't hand-roll)
| Need | Use |
|---|---|
| Any modal or popup panel | `components/ui/Dialog.tsx` (Escape, focus trap, scroll lock, return focus) |
| "Are you sure?" or pick-one questions | `confirmAction` / `chooseAction` from `components/ui/ConfirmDialog.tsx`, never `window.confirm` |
| Undo after a destructive action | `undoToast` from `components/ui/undoToast.tsx`; prefer undo over a confirm for small, reversible things |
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
  `btn-danger` only for the destructive choice inside a confirm. Filter tabs use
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
