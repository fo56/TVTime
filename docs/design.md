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
- Any other colour is a **pastel accent**: small highlights, chart marks, badges, focus details. Never a page or card background, never body text.
- Accents are tokens in `frontend/src/app/styles/variables.css` with a light and a dark value, checked for contrast in both themes. Semantic success/error colours are the only non-pastel exceptions.
- `--colors-accent-magenta` is an unused leftover; don't build on it.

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