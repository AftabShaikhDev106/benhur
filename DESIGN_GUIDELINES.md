# Design Guidelines — Maison Benhur

## Aesthetic Philosophy

Maison Benhur translates the stillness and craft of a Parisian haute parfumerie salon into a digital experience. Every screen prioritizes **editorial restraint, generous negative space, crisp typographic contrast, and tactile material tones** over noisy promotional banners or generic SaaS cards.

## Color Tokens (`resources/js/styles/index.css` `@theme`)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `ivory-100` | `#FAF7F2` | Primary storefront & admin canvas |
| `ivory-200` | `#F4EFE6` | Secondary editorial bands, packshot backing |
| `ivory-50` | `#FDFBF7` | Elevated cards, inputs, modals, drawers |
| `sand-200` | `#E5DBCA` | Hairline 1px borders and structural dividers |
| `ink-950` | `#141210` | Primary serif headings, dark footer, primary CTAs |
| `ink-900` | `#1C1917` | Body text |
| `ink-500` | `#6E665E` | Secondary metadata, olfactory sub-labels |
| `gold-500` | `#9E7B4F` | Prestige accents, eyebrows, active highlights |
| `gold-300` | `#D4BC8B` | Gold highlights on obsidian backgrounds |

## Typography

- **Display & Headings:** `Cormorant Garamond` (weights 300–600, regular & italic) for section titles, product names, and editorial storytelling.
- **UI & Metadata:** `Inter` (weights 300–600) with wide uppercase tracking (`0.18em`–`0.26em`) for eyebrows, navigation, buttons, and technical fragrance specifications.

## Component Rules

1. **Zero Heavy Rounding:** Use crisp `0px` corners on cards, buttons, drawers, and inputs to preserve architectural print-editorial poise.
2. **Minimal Hairlines:** Rely on `1px solid #E5DBCA` dividers and tonal background shifts (`#FAF7F2` → `#FDFBF7`) instead of drop shadows.
3. **Product Photography:** Uniform warm alabaster studio lighting (`#F7F3EB`) for bottle packshots (`3:4` aspect ratio) and sunlit travertine editorial photography for hero/campaign banners.
4. **Motion:** Smooth `cubic-bezier(0.22, 1, 0.36, 1)` transitions for image cross-fades, mega-menu reveals, and drawer slides.
