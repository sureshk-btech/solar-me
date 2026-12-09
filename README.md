# SURESH KUMAR — A Journey Through Me

An interactive, cinematic 3D solar-system personal portfolio inspired by deep-space exploration — where every celestial body represents a chapter of personality, craft, curiosity, and story.

> *"Not everything in the universe needs an explanation. Some things are better explored."*

---

## Planetary Map

| Destination | Chapter | Highlights |
| --- | --- | --- |
| **Sun** | The Centre of My Universe | Identity, origin note & philosophy |
| **Mercury** | Curiosity | Exploration, learning & creative rabbit holes |
| **Venus** | Aesthetics & Taste | Retrograde spin, typography, hierarchy & atmospheric UI craft |
| **Earth** | Home: Chennai, India | Roots, night-side city lights with a warm Chennai glow, revolving satellite & Moon |
| **Mars** | The AI Laboratory | AI-assisted engineering, intelligent workflows & automation experiments |
| **Jupiter** | Building Digital Experiences | Enterprise frontend architecture, design systems, configurable education & Galilean moons |
| **Saturn** | Beyond the Code | Photography, cinematography, travel, music & multi-band icy rings |
| **Neptune** | Connect With Me | Validated social profiles & live Express + Resend contact transmission form |
| **Pluto** | Be Like Pluto | Rebellious tilted Kuiper orbit — *"Demoted in 2006. Unbothered since forever."* |

---

## Key Features

- **Real-Time 3D Solar System**: Procedural albedo, bump, cloud, night-city-light, and radial ring textures paired with custom GLSL shaders for animated solar plasma, layered corona, horizontal anamorphic solar lens flare, and sunlight-directional Fresnel atmospheric scattering.
- **Living Deep-Space Environment**:
  - 10,000-star spectral starfield + volumetric GLSL Milky Way dust dome.
  - GPU-instanced **Main Asteroid Belt** (between Mars and Jupiter) and **Kuiper Belt** (around Pluto).
  - Sculpted **Earth communications satellite** + **Moon** and **Jupiter's three Galilean moons** (*Io, Europa, Ganymede*).
  - Cruising delta-wing **Space Jet** with banking turns and fading electric-blue ion trail.
  - Occasional distant **comets** streaking across the starfield.
  - Permanently anchored distant **Interstellar-inspired Black Hole** with Keplerian accretion disk and relativistic lensing halo.
- **Restrained 70mm Cinema Optics**: Selective desktop HDR `UnrealBloomPass` (automatically bypassed on mobile for smooth 60 FPS), soft edge vignette, and WebGL error boundary + interactive CSS fallback.
- **Cinematic Camera & 360° Inspection**: Smooth eased arced flights between planets with subtle peripheral warp streaks, full 360° orbit-drag inspection around any focused planet, 5-beat skippable intro sequence (`localStorage`-persisted), URL hash routing (`#/<planet>`), and full `prefers-reduced-motion` support.
- **Adaptive Per-Planet Soundscape**: Strictly opt-in generative Web Audio API synth that smoothly morphs harmonic voicings per planet with a subtle cosmic flight whoosh.
- **JSON-Driven Content**: All copy, orbital parameters, camera framing, social profiles, and education fields live in `src/data/*.json` — adding a planet in `planets.json` automatically wires it into the 3D scene, navigation rail, hash routing, and keyboard controls.
- **Production Contact API**: Express backend (`POST /api/contact`) with Zod validation, Helmet headers, CORS, IP rate limiting, honeypot spam protection, HTML escaping, and transactional email delivery via Resend.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, Framer Motion, Lucide Icons
- **Backend**: Express 5, Zod, Resend, Helmet, CORS, Express Rate Limit
- **Testing & Quality**: Vitest, Testing Library, Supertest, Playwright, Oxlint

---

## Project Structure

```text
├── .agents/skills/          # Project-specific Antigravity Agent Skills
├── e2e/                     # Playwright end-to-end tests
├── public/                  # Static assets (monochrome black-hole favicon.svg)
├── server/                  # Express contact API (index.ts, routes/contact.ts)
└── src/
    ├── components/
    │   ├── Content/         # PlanetContent editorial story sheets
    │   ├── Navigation/      # Unobtrusive orbital index rail & breadcrumb HUD
    │   ├── SolarSystem/     # 3D Sun, Planet, Moons, Satellite, Belts, Jet, BlackHole, Comets, Optics
    │   └── UI/              # IntroSequence, LoadingScreen, SoundControl, ContactForm
    ├── data/                # JSON-driven content (site, planets, profile, education, social)
    ├── hooks/               # useCameraTransition, usePlanetNavigation, useReducedMotion, useViewport
    ├── scenes/              # SolarSystemScene canvas & WebGL fallback
    ├── services/            # Adaptive Web Audio engine & contact API client
    ├── styles/              # global.css, solar-system.css, animations.css
    ├── types/               # Strict TypeScript schemas
    └── utils/               # Procedural CanvasTexture generators & validators
```

---

## Getting Started

```bash
git clone https://github.com/sureshk-btech/solar-me.git
cd solar-me
npm install
cp .env.example .env
npm run dev
```

- **Frontend**: `http://localhost:5173`
- **Contact API**: `http://localhost:3001` (proxied at `/api/*` by Vite)

---

## Configuration

1. **Email Delivery (`.env`)** — Copy `.env.example` to `.env` and set:
   ```env
   RESEND_API_KEY=your_resend_api_key
   CONTACT_EMAIL=you@example.com
   FROM_EMAIL="Portfolio <onboarding@resend.dev>"
   ```
   *(Never commit `.env` — it is excluded by `.gitignore`.)*
2. **Education (`src/data/education.json`)** — Populate `degree`, `institution`, and `graduationYear` to display your Education block on Jupiter (hidden automatically while empty).
3. **Social Profiles (`src/data/social.json`)** — Add valid `https://` or `mailto:` URLs; Neptune automatically renders only configured valid links.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run Vite frontend and Express API concurrently |
| `npm run build` | Type-check frontend + backend and build production bundle |
| `npm test` | Run Vitest unit, component, and Supertest API tests |
| `npm run test:e2e` | Run Playwright end-to-end suite |
| `npm run lint` | Run Oxlint checks |
| `npm run preview` | Preview the production Vite build |
