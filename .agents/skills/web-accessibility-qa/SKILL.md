---
name: web-accessibility-qa
description: Accessibility standards for interactive 3D web experiences, keyboard navigation, ARIA live announcements, automated Vitest and Playwright verification, and visual QA workflow for ORBIT.
---

# Web Accessibility & Quality Assurance — ORBIT

Use this skill when implementing keyboard/screen-reader accessibility and running automated and visual verification in `orbit-personal-portfolio`.

## Accessible 3D Navigation
- Never lock essential information inside `<canvas>` pixels alone. Pair the 3D scene with a semantic, keyboard-navigable planetary navigation landmark (`<nav aria-label="Solar system destinations">`) containing real `<button>` elements for the Sun and every planet.
- Support keyboard shortcuts without trapping focus:
  - `Tab` / `Shift+Tab` traverses planetary controls, sound toggle, return-to-overview button, and content actions cleanly with visible `:focus-visible` rings.
  - `Escape` skips the intro or returns from a focused planet back to the solar system overview.
  - `ArrowLeft` / `ArrowRight` cycles destinations when focus is within the orbital navigation bar.
- Announce active planet transitions and contact form statuses via an `aria-live="polite"` region.
- Give the `<canvas>` container a meaningful `role="region"` and `aria-label`, and provide a WebGL fallback view if WebGL is unavailable.

## Accessible Contact Form
- Every form field (`Name`, `Email`, `Subject`, `Message`) uses explicit `<label htmlFor>`, `aria-invalid`, `aria-describedby` pointing to inline validation errors, and clear loading/success/error states.
- Include a hidden honeypot field (`aria-hidden="true"`, `tabIndex={-1}`, off-screen) for non-intrusive bot mitigation without CAPTCHAs.

## Verification Checklist
1. **TypeScript & Build**: Run `npx tsc --noEmit` and `npm run build` with zero errors.
2. **Unit & API Tests (Vitest)**: Verify JSON data integrity, planet configuration loading, social link filtering, ContactForm client validation, and Express `/api/contact` Zod validation + honeypot + rate-limit handling.
3. **End-to-End & Visual QA (Playwright / Browser)**:
   - Verify app renders on desktop (`1440x900`) and mobile (`390x844`) with zero console errors or broken assets.
   - Verify intro sequence + skip action, planet selection via navigation and 3D canvas, smooth content swaps, return-to-overview, URL hash Back/Forward, reduced-motion mode, and Neptune contact form validation.
   - Inspect real rendered screenshots before declaring completion.
