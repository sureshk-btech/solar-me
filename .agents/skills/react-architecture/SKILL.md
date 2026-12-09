---
name: react-architecture
description: TypeScript React architecture, JSON-driven content configuration, clean separation of 3D state and UI, URL hash synchronization, and Three.js resource lifecycle for ORBIT.
---

# React Architecture — ORBIT

Use this skill when designing state, data schemas, hooks, component boundaries, and backend API clients in `orbit-personal-portfolio`.

## JSON-Driven Content Architecture
- Zero hardcoded personal copy, planet stats, social links, or education fields inside React components.
- All copy, orbital parameters, camera framing, surface presets, and metadata live in typed JSON files under `src/data/`:
  - `site.json` (title, subtitle, taglines, intro beats, UI labels)
  - `planets.json` (ordered celestial bodies — Sun + planets — with ID, orbital mechanics, visual config, camera offsets, and chapter content)
  - `profile.json` (Suresh Kumar's identity, location, professional overview, skills)
  - `social.json` (social profiles; render only entries with non-empty valid `http(s)` or `mailto:` URLs)
  - `education.json` (configurable degree, institution, graduation year)
- Adding a new planet to `planets.json` must automatically add it to the 3D scene, orbital paths, planetary navigation, hash routing, and keyboard navigation without rewriting components.

## State & Routing Boundaries
- Keep high-frequency 60fps animation state (`orbitAngle`, `worldPosition`, camera interpolation vectors) in mutable `useRef` objects inside Three.js `useFrame` loops — never call `setState` per frame.
- Manage low-frequency navigation state (`activePlanetId`, `hoveredPlanetId`, `introComplete`, `soundEnabled`) cleanly via dedicated hooks (`usePlanetNavigation`, `useCameraTransition`, `useReducedMotion`).
- Synchronize `activePlanetId` with `window.location.hash` (e.g., `#/`, `#/sun`, `#/earth`, `#/neptune`) and handle `hashchange` / `popstate` so browser Back and Forward buttons navigate between planets and overview naturally.

## Type Safety & Resource Hygiene
- Enable strict TypeScript (`strict: true`, no `any`). Export shared interfaces from `src/types/orbit.ts`.
- Keep Express backend cleanly separated in `server/` with Zod schema validation, Helmet security headers, CORS, rate limiting, honeypot spam protection, and Resend email dispatch reading strictly from environment variables (`process.env`).
- Never bundle or reference server secrets in `src/` or `src/data/*.json`.
