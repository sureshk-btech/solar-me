---
name: creative-frontend-design
description: Minimalist cinematic UI system, editorial space-exploration typography, palette discipline, and non-template layout architecture for ORBIT.
---

# Creative Frontend Design — ORBIT

Use this skill when styling overlays, typography, planetary navigation, content chapters, and responsive layouts in `orbit-personal-portfolio`.

## Visual Identity & Palette
- Background void: `#03050B`
- Deep space surface: `#070D19`
- Electric celestial blue: `#72BFFF`
- Warm solar gold: `#FFC978`
- Primary ink: `#F2F5FA`
- Muted secondary ink: `#9AA8BC`
- Surface overlays use restrained dark translucent panels (`rgba(7, 13, 25, 0.72)` with subtle `1px solid rgba(242, 245, 250, 0.10)` hairlines and soft atmospheric backdrop blur), letting the 3D planet breathe beside the text.

## Anti-Template Restraint
- **No** traditional horizontal website navbar, **no** neon gaming HUD borders, **no** generic card grids of identical icon boxes, **no** fake stat counters, **no** gradient text clichés.
- **No** eyebrow/kicker labels stacked artificially above headings when the heading and planet context already speak clearly.
- Keep planetary navigation unobtrusive: an astronomical orbital index rail (minimal dots/coordinates with planet names revealed cleanly on hover/focus/active) plus a subtle breadcrumb/location indicator at top-left.

## Typography & Hierarchy
- Pair an expressive editorial/geometric display typeface (e.g., `Syne` or `Cormorant Garamond` / `Space Grotesk` via Google Fonts with clean fallbacks) for titles and chapter headings with a crisp, highly readable humanist sans (`Plus Jakarta Sans` or `Inter`) for narrative copy and `JetBrains Mono` strictly for orbital telemetry/coordinates (never as decorative filler).
- Maintain comfortable reading measure (`max-width: 52ch` inside floating story panels), crisp contrast (`>= 4.5:1` for body text), and generous vertical rhythm.
- Style native browser surfaces (`::selection`, scrollbars, `:focus-visible` outlines, input carets) in the palette.

## Responsive Adaptation
- **Desktop (`>= 1024px`)**: Planet framed left-of-center; editorial story sheet floats right-aligned with generous space; minimal orbital index along bottom or left rail.
- **Tablet (`768px–1023px`)**: Centered upper planet framing with bottom translucent sheet.
- **Mobile (`< 768px`)**: Keep the live 3D solar system visible behind/above; provide a touch-friendly bottom planet selector strip and expandable story drawer with clean typography and zero horizontal overflow.
