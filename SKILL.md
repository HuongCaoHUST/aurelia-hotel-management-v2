---
name: aurelia-visual-design
description: Apply the Aurelia five-star Ha Long Bay hotel visual identity to frontend interfaces, especially gradients, color usage, surfaces, booking flows, and ambient visual effects.
---

# Aurelia Visual Design Skill

## Purpose

Use this skill whenever creating, modifying, or reviewing Aurelia Hotel website interfaces, booking experiences, guest-facing pages, or the Staff Portal.

The visual direction is **Luxury Coastal Contemporary**: calm, refined, modern, and rooted in Ha Long Bay. The interface should feel premium through restraint, spacing, material-like surfaces, subtle lighting, and carefully controlled accents—not through excessive gold, ornament, or heavy shadows.

The supplied Aurelia Brand Guideline is the source of truth. Do not invent a new brand palette or replace the established identity.

## 1. Brand principles

- **Serene:** generous whitespace, calm rhythm, uncluttered layouts.
- **Refined:** careful typography, alignment, borders, and interaction details.
- **Sincere:** warm and clear language; avoid exaggerated luxury claims.
- **Rooted:** draw visual inspiration from Ha Long Bay's limestone karsts, jade-green water, and amber sunsets.
- Balance classic and modern. Keep the result reserved and quiet, but not dated or overly traditional.

## 2. Official color palette

Use these exact brand colors as the foundation:

| Token | Hex | Intended use |
|---|---|---|
| Bay Night | `#12302F` | Primary dark base, hero sections, dark navigation, footer |
| Jade Water | `#4F7F78` | Secondary brand color, supporting surfaces and accents |
| Champagne Gold | `#B08D57` | Gold brand accent |
| Limestone | `#E9E3D8` | Secondary light surface |
| Pearl | `#FBF9F5` | Main light surface |
| Ink | `#1B1F1E` | Primary text on light backgrounds |
| Stone | `#66706C` | Secondary text on light backgrounds |
| Copper | `#B07850` | Logo-gradient starting color and restrained warm accent |

### Color proportion

Use the guideline's approximate proportion as a visual target:

- 60% Pearl / Champagne light surfaces
- 30% Bay Night
- 10% Copper + Jade accents

This is a compositional guideline, not a requirement to make every page mathematically exact.

## 3. Approved gradients

Use gradients to add depth while keeping the brand recognizable. Prefer a small number of intentional gradient moments over applying gradients to every component.

### A. Brand gradient — Copper to Champagne

Primary brand gradient derived from the logo artwork.

```css
linear-gradient(110deg, #B07850 0%, #C99B78 35%, #E9E3D8 100%)
```

Use for:
- Gold brand accents and decorative highlights
- Selected premium details
- Large decorative strokes or subtle luminous edges

Do not use this gradient for small text on light backgrounds. Copper on Pearl does not provide sufficient contrast for normal-size text.

### B. Deep Emerald — primary dark gradient

```css
linear-gradient(125deg, #12302F 0%, #24514B 45%, #4F7F78 100%)
```

Use for:
- Hero backgrounds
- Dark promotional sections
- Large feature panels
- Dark visual backdrops for white wordmarks

This should be the primary gradient for the website's dark visual identity.

### C. Sunset Champagne — warm CTA gradient

```css
linear-gradient(120deg, #B07850 0%, #D5AC85 48%, #F4E5CF 100%)
```

Use selectively for:
- Primary booking CTA
- Premium offer highlights
- Small, high-priority interactive accents

Keep button labels dark (prefer `#12302F`) and ensure adequate contrast. Do not apply this gradient to every button.

### D. Ocean Mist — cool supporting gradient

```css
linear-gradient(135deg, #12302F 0%, #426E69 40%, #B8CFC5 100%)
```

Use for:
- Spa and wellness sections
- Amenity feature cards
- Supporting visual panels
- Subtle background treatments

### E. Pearl Glow — light surface gradient

```css
linear-gradient(135deg, #E9E3D8 0%, #F5E8D8 45%, #D6B99A 100%)
```

Use for:
- Light feature cards
- Booking form surroundings
- Room and amenity content surfaces
- Soft transitions between light sections

Avoid using it behind dense text if it reduces readability.

## 4. CSS design tokens

When the project has an existing token system, integrate these values into it instead of creating duplicate variables. Otherwise, use:

```css
:root {
  /* Core brand colors */
  --color-bay-night: #12302F;
  --color-jade-water: #4F7F78;
  --color-champagne-gold: #B08D57;
  --color-limestone: #E9E3D8;
  --color-pearl: #FBF9F5;
  --color-ink: #1B1F1E;
  --color-stone: #66706C;
  --color-copper: #B07850;

  /* Brand gradients */
  --gradient-brand:
    linear-gradient(110deg, #B07850 0%, #C99B78 35%, #E9E3D8 100%);

  --gradient-emerald:
    linear-gradient(125deg, #12302F 0%, #24514B 45%, #4F7F78 100%);

  --gradient-champagne:
    linear-gradient(120deg, #B07850 0%, #D5AC85 48%, #F4E5CF 100%);

  --gradient-ocean:
    linear-gradient(135deg, #12302F 0%, #426E69 40%, #B8CFC5 100%);

  --gradient-pearl:
    linear-gradient(135deg, #E9E3D8 0%, #F5E8D8 45%, #D6B99A 100%);

  /* Surfaces */
  --surface-main: var(--color-pearl);
  --surface-secondary: var(--color-limestone);
  --surface-dark: var(--color-bay-night);

  /* Text */
  --text-primary: var(--color-ink);
  --text-secondary: var(--color-stone);

  /* Shape */
  --radius-control: 4px;
}
```

## 5. Gradient and lighting implementation

For modern depth, use layered radial gradients over a solid brand gradient. The lighting should feel like reflected light over calm water or a warm sunset—not neon, cyberpunk, or a strong metallic effect.

Example hero background:

```css
.aurelia-hero {
  background:
    radial-gradient(
      ellipse at 75% 20%,
      rgba(79, 127, 120, 0.35),
      transparent 45%
    ),
    radial-gradient(
      ellipse at 15% 85%,
      rgba(176, 120, 80, 0.20),
      transparent 40%
    ),
    linear-gradient(
      125deg,
      #0B2524 0%,
      #12302F 55%,
      #1D4641 100%
    );
}
```

Guidelines:
- Keep ambient glow low-opacity and localized.
- Use large, soft radial gradients rather than sharp color bands.
- Keep the main text area calm and readable.
- Do not let decorative lighting compete with photography, headings, or booking actions.
- Use animation sparingly. If an ambient gradient moves, use a slow cycle and respect `prefers-reduced-motion`.

Example glass surface:

```css
.aurelia-glass {
  background: rgba(251, 249, 245, 0.12);
  border: 1px solid rgba(233, 227, 216, 0.20);
  backdrop-filter: blur(20px);
}
```

Use glassmorphism only for floating panels or overlays where it improves hierarchy. Do not make every card translucent.

## 6. Component application

| Component | Recommended treatment |
|---|---|
| Hero | Bay Night or Deep Emerald, subtle jade/copper ambient light |
| Main navigation | Bay Night on dark layouts; Pearl on light layouts |
| Primary booking CTA | Sunset Champagne, dark text |
| Secondary CTA | Transparent or Bay Night surface with a restrained border |
| Booking panel | Pearl or subtle glass surface; clear field boundaries |
| Room cards | Pearl / Limestone, photography-led |
| Spa and amenities | Ocean Mist used selectively |
| Footer | Bay Night with restrained Champagne/Copper details |
| Focus state | 2px Champagne Gold outline, as specified in the guideline |

Buttons should use a 4px radius. Avoid overly pill-shaped controls unless an existing product requirement explicitly calls for them.

## 7. Typography and layout

Use the brand's typography pairing:

- **Cormorant Garamond:** display headings, editorial statements, quotations, and featured numbers. Use light or regular weights for large headings; avoid small text.
- **Manrope:** body copy, buttons, forms, tables, menus, and operational interfaces.

Layout principles:
- Preserve generous whitespace.
- Keep text blocks relatively short and readable.
- Use serif typography to establish the hotel's editorial character, not for functional controls.
- Use Manrope for all interactive elements.
- Keep layouts calm and structured; avoid excessive cards, borders, and decorative dividers.

## 8. Accessibility and contrast

Follow the brand guideline's contrast guidance:

- Ink on Pearl: 15.83:1 (AAA)
- Stone on Pearl: 4.87:1 (AA)
- `#8A5A36` on Pearl: 5.55:1 (AA)
- Limestone on Bay Night: 11.04:1 (AAA)
- `#B07850` on Bay Night: 3.79:1 (large text only)
- Jade Water on Pearl: 4.30:1 (large text only)
- `#B07850` on Pearl: 3.54:1 (large text only)

Rules:
- Do not use Copper (`#B07850`) for small text on Pearl.
- For small accent text on light surfaces, use Deep Bronze `#8A5A36`.
- Use Pearl/Limestone or another high-contrast light color for text on Bay Night.
- Never rely on gradient color alone to communicate status or meaning.
- Check actual contrast for text placed over gradients and images.

## 9. Brand graphic language

The brand uses two recognizable devices:

- **Arch:** rounded at the top and square at the base. Use to frame photography, doors, buttons, and cards.
- **Karst line:** a quiet repeating pattern inspired by Ha Long Bay's limestone formations.

Use only one device prominently in a single layout. Keep the pattern subtle:
- Copper on Bay Night, or
- Jade on Pearl,
- At 30% opacity or less.

Photography should favor natural light, sunrise or golden hour, the bay, limestone, water, timber, stone, and linen. Avoid heavy filters and artificial-looking color grading.

## 10. Do and don't

### Do
- Use Bay Night as the recognizable dark anchor.
- Use Pearl and Limestone to create calm, spacious light sections.
- Reserve Champagne and Copper for meaningful accents.
- Use gradients to add depth, not to replace the core palette.
- Keep motion slow, subtle, and purposeful.
- Let real property photography remain the visual focus.

### Don't
- Do not introduce unrelated neon, purple, electric blue, or saturated gold palettes.
- Do not use black-and-yellow luxury styling.
- Do not apply gold gradients to every button, heading, card, or border.
- Do not use strong glow, hard shadows, or excessive glassmorphism.
- Do not place low-contrast Copper text on light surfaces.
- Do not distort, redraw, retype, recolor, or add effects to the official logo.
- Do not use both the arch and karst pattern at full strength in the same layout.

## 11. Implementation workflow for the coding agent

When asked to build or modify an Aurelia interface:

1. Inspect the existing project structure, framework, styling approach, and design tokens before editing.
2. Locate and reuse existing components. Do not replace the project's architecture unnecessarily.
3. Add or update centralized color and gradient tokens first.
4. Apply the palette according to component purpose and the 60/30/10 visual proportion.
5. Use Deep Emerald for dark hero areas and Sunset Champagne sparingly for primary booking actions.
6. Add ambient lighting only where it improves depth and hierarchy.
7. Preserve typography roles: Cormorant Garamond for editorial headings, Manrope for functional UI.
8. Check contrast, responsive behavior, focus states, and reduced-motion behavior.
9. Avoid unrelated refactors. Make the smallest coherent set of changes.
10. After implementation, report which files changed and summarize the visual decisions.

## 12. Definition of done

An Aurelia interface is visually aligned when:

- The official palette remains recognizable.
- Bay Night, Pearl, and restrained Champagne/Copper accents establish the hierarchy.
- Gradients are purposeful and do not overwhelm the content.
- The result feels contemporary and coastal rather than old-fashioned or overly ornate.
- Typography follows the serif/editorial and sans-serif/functional split.
- Booking actions are obvious and accessible.
- Text contrast, keyboard focus, responsive layouts, and reduced motion have been considered.
