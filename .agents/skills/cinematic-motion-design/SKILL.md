---
name: cinematic-motion-design
description: Cinematic camera choreography, eased 3D-to-UI transitions, introductory sequence pacing, and reduced-motion adaptation for ORBIT's Interstellar-inspired space exploration experience.
---

# Cinematic Motion Design — ORBIT

Use this skill when designing or tuning 3D camera transitions, the opening sequence, planetary focus reveals, and motion accessibility.

## Camera Choreography
- Treat the camera like a cinema rig on a fluid dolly, never a snapping teleport or twitchy FPS controller.
- Interpolate both `camera.position` and `controls.target` simultaneously using a smooth parametric progress curve (`duration`: `2.2s–2.8s`, quintic/cubic ease-in-out `t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2`) along a gently arced path so the camera sweeps around planets rather than clipping through the Sun or planetary geometry.
- Track a focused planet's live world position during orbit so the camera glides seamlessly alongside it without jitter.
- Offset the close-up `camera.target` slightly opposite the content panel side (e.g., planet framed in the left 45% of desktop viewport, narrative panel floating cleanly on the right) so the planet remains the visual hero while the story is effortless to read.
- Add ultra-subtle pointer parallax in overview mode (`±0.6` units damped) and suspend aggressive camera damping conflicts when user orbit-drags.

## Introductory Sequence
- Pacing: 5–7 seconds total across five beat-matched phases:
  1. Deep dark space (`#03050B`) as distant starlight fades in.
  2. Warm solar ignition at center.
  3. Slow camera pullback revealing the orbital system.
  4. Title emergence (`ORBIT` / `A Journey Through Me`).
  5. Quiet prompt (`Choose a planet. Explore a story.`) dissolving into live interactivity.
- Always provide an immediate, keyboard-accessible **Skip intro** button (`Esc` or click) and persist completion in `localStorage` so returning visitors enter straight into the live solar system (with an option to replay).

## Synchronized UI Choreography
- Stagger planet panel entrance slightly behind camera arrival (begin reveal around 55–65% through the camera glide) using exponential ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`), `transform` and `opacity` only.
- Synchronize subtle ambient backdrop shifts (deep space vignette tinting toward the selected planet's accent hue) so each planet feels like its own chapter.

## Reduced-Motion Accessibility
- Honor `prefers-reduced-motion: reduce` globally across Three.js and Framer Motion:
  - Skip the animated intro automatically (jump straight to the interactive overview).
  - Replace 2.5s sweeping camera flights with fast, calm cross-dissolved framing (`0.35s` or direct cut with opacity crossfade on UI).
  - Freeze or drastically slow orbital revolution and eliminate pointer parallax.
