---
name: 3d-web-experience
description: Three.js and React Three Fiber architecture for ORBIT's interactive 3D solar system — procedural planetary shaders, atmospheric scattering, lighting, orbital mechanics, GPU budget, and WebGL fallback strategies.
---

# 3D Web Experience — ORBIT Solar System

Use this skill when building or modifying any 3D scene component, shader, material, lighting rig, or orbital mechanic in `orbit-personal-portfolio`.

## Scene Architecture
- Keep the WebGL canvas full-viewport (`100vw x 100dvh`) behind a pointer-events-passthrough UI layer (`pointer-events: none` on wrappers, `pointer-events: auto` on interactive controls).
- Use a single `<Canvas>` with `dpr={[1, 2]}` (capped at `[1, 1.5]` on coarse/mobile viewports), `gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}`.
- Place the Sun at origin `[0, 0, 0]` as the primary `pointLight` (high intensity, physically smooth decay) paired with subtle ambient fill and hemisphere tint so dark sides remain readable rather than crushed pure black.

## Procedural Planets & Atmospheric Scattering
- Generate high-detail procedural surface textures on offscreen `<canvas>` (diffuse, bump/roughness, cloud layer where applicable) or custom GLSL `ShaderMaterial` so the scene loads instantaneously with zero broken external image dependencies.
- Wrap planets with an atmospheric Fresnel rim shader (`AdditiveBlending`, `BackSide`, `depthWrite: false`) tuned to each planet's atmosphere color (Earth azure, Mars dusty ochre, Jupiter banded cream/amber, Saturn golden-ivory, Neptune deep cobalt, Mercury subtle warm limb).
- Render Saturn's ring system using a custom ring geometry (`RingGeometry` with radial UV mapping) and a multi-band translucent alpha/color procedural texture that responds to sunlight and casts/receives subtle shading.
- Render the Sun with an animated GLSL plasma surface shader plus layered volumetric-style additive corona glow planes/shells.

## Orbital Mechanics & Composition
- Prioritize artistic readability and navigation over astronomical scale. Space orbital radii cleanly with subtle orbital inclinations (`±1°–4°`) so the system reads with cinematic depth.
- Render orbital paths with crisp, thin anti-aliased line loops (`THREE.LineLoop` / drei `<Line>`) at low opacity that brighten smoothly when their corresponding planet is hovered or selected.
- Slow or pause orbital revolution gently when a planet is focused or hovered so clicking and close-up framing remain rock-steady.

## Performance & Cleanup
- Use instanced rendering / `BufferGeometry` point clouds for multi-layered starfields and distant nebula dust (keep mobile particle count ≤ 40% of desktop).
- Keep sphere segment counts reasonable (`48x48` desktop, `32x32` mobile) and memoize geometries, materials, and procedural `CanvasTexture` instances with `useMemo`.
- Dispose every dynamically created `BufferGeometry`, `Material`, and `CanvasTexture` in `useEffect` cleanup hooks to prevent WebGL memory leaks.
- Wrap `<Canvas>` in a WebGL error boundary and detect WebGL availability upfront; if WebGL fails or context is lost, render an atmospheric CSS-rendered interactive planetary fallback so all content remains fully accessible.
