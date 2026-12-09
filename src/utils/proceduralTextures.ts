import * as THREE from 'three';
import type { SurfaceConfig, SurfaceType } from '../types/orbit';

export interface ProceduralPlanetTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  cloudMap?: THREE.CanvasTexture;
  nightMap?: THREE.CanvasTexture;
  ringMap?: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, periodX: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % periodX) + periodX) % periodX;
  const x1 = ((xi + 1) % periodX + periodX) % periodX;

  const a = hash2(x0, yi, seed);
  const b = hash2(x1, yi, seed);
  const c = hash2(x0, yi + 1, seed);
  const d = hash2(x1, yi + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(
  u: number,
  v: number,
  freqX: number,
  freqY: number,
  octaves: number,
  seed: number,
): number {
  let value = 0;
  let amp = 0.5;
  let fx = freqX;
  let fy = freqY;

  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(u * fx, v * fy, Math.max(2, Math.round(fx)), seed + i * 17);
    fx *= 2;
    fy *= 2;
    amp *= 0.5;
  }
  return value;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r * 255, c.g * 255, c.b * 255];
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function buildRingTexture(
  innerHex: string,
  outerHex: string,
): THREE.CanvasTexture {
  const width = 512;
  const height = 32;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  const innerRgb = hexToRgb(innerHex);
  const outerRgb = hexToRgb(outerHex);
  const img = ctx.createImageData(width, height);

  for (let x = 0; x < width; x++) {
    const t = x / (width - 1);

    // Realistic Saturn ring density profile (C, B, Cassini Division, A, Encke gap)
    let density = 0;
    if (t < 0.16) {
      density = lerp(0.06, 0.24, t / 0.16);
    } else if (t < 0.56) {
      const band = Math.sin(t * 92) * 0.1 + Math.sin(t * 210) * 0.05;
      density = 0.72 + band;
    } else if (t < 0.635) {
      // Cassini Division
      density = 0.04;
    } else if (t < 0.87) {
      const band = Math.sin(t * 130) * 0.08;
      density = 0.54 + band;
    } else if (t < 0.895) {
      // Encke gap
      density = 0.08;
    } else {
      density = lerp(0.36, 0.0, (t - 0.895) / 0.105);
    }

    const grain = 0.88 + 0.12 * Math.sin(t * 420 + Math.cos(t * 180));
    const r = lerp(innerRgb[0], outerRgb[0], t) * grain;
    const g = lerp(innerRgb[1], outerRgb[1], t) * grain;
    const b = lerp(innerRgb[2], outerRgb[2], t) * grain;
    const a = Math.max(0, Math.min(1, density)) * 230;

    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      img.data[idx] = clampByte(r);
      img.data[idx + 1] = clampByte(g);
      img.data[idx + 2] = clampByte(b);
      img.data[idx + 3] = clampByte(a);
    }
  }

  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function buildCloudTexture(width: number, height: number): THREE.CanvasTexture {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const poleFade = Math.sin(v * Math.PI);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const warp = fbm(u, v, 6, 4, 3, 91) * 0.14;
      const n = fbm(u + warp, v * 1.15, 8, 5, 5, 42);
      const wisps = Math.max(0, (n - 0.49) * 2.7) * (0.45 + 0.55 * poleFade);
      const alpha = clampByte(Math.min(1, wisps) * 210);
      const idx = (y * width + x) * 4;
      img.data[idx] = 242;
      img.data[idx + 1] = 247;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = alpha;
    }
  }

  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function seedForType(type: SurfaceType): number {
  switch (type) {
    case 'mercury':
      return 11;
    case 'venus':
      return 17;
    case 'earth':
      return 23;
    case 'mars':
      return 37;
    case 'jupiter':
      return 53;
    case 'saturn':
      return 71;
    case 'neptune':
      return 89;
    case 'pluto':
      return 107;
    default:
      return 7;
  }
}

export function createProceduralPlanetTextures(
  surface: SurfaceConfig,
  highQuality: boolean,
): ProceduralPlanetTextures {
  const width = highQuality ? 512 : 256;
  const height = highQuality ? 256 : 128;

  const albedoCanvas = createCanvas(width, height);
  const bumpCanvas = createCanvas(width, height);
  const nightCanvas =
    surface.type === 'earth' && surface.hasNightLights
      ? createCanvas(width, height)
      : null;
  const albedoCtx = albedoCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  const nightCtx = nightCanvas ? nightCanvas.getContext('2d') : null;

  if (albedoCtx && bumpCtx) {
    const albedoImg = albedoCtx.createImageData(width, height);
    const bumpImg = bumpCtx.createImageData(width, height);
    const nightImg = nightCtx ? nightCtx.createImageData(width, height) : null;

    const baseRgb = hexToRgb(surface.baseColor);
    const secRgb = hexToRgb(surface.secondaryColor);
    const accRgb = hexToRgb(surface.accentColor);
    const seed = seedForType(surface.type);

    // Deterministic crater sites for Mercury, Mars, and Pluto
    const craters: Array<{ u: number; v: number; r: number; depth: number }> = [];
    if (surface.type === 'mercury' || surface.type === 'mars' || surface.type === 'pluto') {
      const count = surface.type === 'mercury' ? 42 : surface.type === 'mars' ? 24 : 18;
      for (let i = 0; i < count; i++) {
        craters.push({
          u: hash2(i, 1.3, seed),
          v: 0.14 + 0.72 * hash2(i, 2.9, seed),
          r: 0.015 + 0.055 * hash2(i, 4.7, seed),
          depth: 0.4 + 0.6 * hash2(i, 6.1, seed),
        });
      }
    }

    for (let y = 0; y < height; y++) {
      const v = y / height;
      const lat = Math.abs(v - 0.5) * 2; // 0 equator -> 1 pole

      for (let x = 0; x < width; x++) {
        const u = x / width;
        let r = baseRgb[0];
        let g = baseRgb[1];
        let b = baseRgb[2];
        let bump = 0.5;

        if (surface.type === 'earth') {
          const warp = fbm(u, v, 5, 3, 3, seed + 5) * 0.12;
          const continent = fbm(u + warp, v, 6, 3, 5, seed);
          const detail = fbm(u, v, 18, 10, 3, seed + 29);

          if (lat > 0.84 + (detail - 0.5) * 0.08) {
            // Polar ice cap
            r = 226;
            g = 236;
            b = 246;
            bump = 0.62;
          } else if (continent > 0.525) {
            // Landmass: coastal green -> highlands ochre -> alpine
            const elev = Math.min(1, (continent - 0.525) / 0.28);
            const aridity = fbm(u, v, 8, 5, 3, seed + 61);
            const greenR = lerp(38, 138, aridity * 0.7 + elev * 0.3);
            const greenG = lerp(94, 122, aridity * 0.5 + elev * 0.2);
            const greenB = lerp(58, 76, aridity * 0.4 + elev * 0.25);
            r = lerp(greenR, 178, Math.max(0, elev - 0.55) * 1.6);
            g = lerp(greenG, 168, Math.max(0, elev - 0.55) * 1.6);
            b = lerp(greenB, 152, Math.max(0, elev - 0.55) * 1.6);
            bump = 0.55 + elev * 0.42 + (detail - 0.5) * 0.12;

            // Golden urban city light clusters concentrated along habitable coastal lowlands
            if (nightImg && lat < 0.72 && elev < 0.58) {
              const coastalBias = Math.max(0, 1 - elev * 2.1);
              const cluster = fbm(u, v, 36, 20, 3, seed + 131);
              const sparkle = hash2(x, y, seed + 211);
              if (cluster > 0.58 && sparkle > 0.72 - coastalBias * 0.16) {
                const lum = Math.min(1, (cluster - 0.58) * 3.8 * (0.55 + coastalBias * 0.65));
                const nIdx = (y * width + x) * 4;
                nightImg.data[nIdx] = 255;
                nightImg.data[nIdx + 1] = clampByte(192 + lum * 36);
                nightImg.data[nIdx + 2] = clampByte(104 + lum * 42);
                nightImg.data[nIdx + 3] = clampByte(lum * 225);
              }
            }
          } else {
            // Deep ocean to shallow coastal turquoise
            const shelf = Math.max(0, (continent - 0.42) / 0.105);
            r = lerp(12, 34, shelf) + detail * 6;
            g = lerp(42, 98, shelf) + detail * 10;
            b = lerp(96, 152, shelf) + detail * 14;
            bump = 0.35;
          }
        } else if (surface.type === 'mercury') {
          const rock = fbm(u, v, 10, 6, 5, seed);
          const fine = fbm(u, v, 28, 14, 3, seed + 13);
          let craterMod = 0;

          for (let i = 0; i < craters.length; i++) {
            const c = craters[i];
            let du = Math.abs(u - c.u);
            if (du > 0.5) du = 1 - du;
            const dv = v - c.v;
            const dist = Math.sqrt(du * du * 2.2 + dv * dv);
            if (dist < c.r * 1.35) {
              const t = dist / c.r;
              if (t < 0.85) {
                craterMod -= (1 - t / 0.85) * 0.34 * c.depth;
              } else {
                craterMod += Math.sin(((t - 0.85) / 0.5) * Math.PI) * 0.18 * c.depth;
              }
            }
          }

          const shade = Math.max(0.15, Math.min(1.15, rock * 0.8 + fine * 0.3 + craterMod));
          r = lerp(secRgb[0], accRgb[0], shade);
          g = lerp(secRgb[1], accRgb[1], shade);
          b = lerp(secRgb[2], accRgb[2], shade);
          bump = Math.max(0, Math.min(1, 0.5 + (rock - 0.5) * 0.55 + craterMod * 1.1));
        } else if (surface.type === 'venus') {
          // Dense swirling sulfuric-gold atmospheric bands & subtle chevron currents
          const warp = fbm(u, v, 6, 4, 4, seed) * 0.14;
          const swirl = fbm(u + warp, v * 1.6, 10, 6, 5, seed + 17);
          const chevron = Math.sin((v + warp * 0.65) * Math.PI * 7.5 + Math.cos(u * Math.PI * 2) * 0.55) * 0.5 + 0.5;
          const blend = Math.max(0, Math.min(1, swirl * 0.64 + chevron * 0.36));

          r = lerp(secRgb[0], accRgb[0], blend);
          g = lerp(secRgb[1], accRgb[1], blend);
          b = lerp(secRgb[2], accRgb[2], blend);

          // Soft bright equatorial cloud haze
          const eqGlow = (1 - lat) * 0.14;
          r = Math.min(255, r + eqGlow * 40);
          g = Math.min(255, g + eqGlow * 32);
          b = Math.min(255, b + eqGlow * 18);
          bump = 0.48 + swirl * 0.12;
        } else if (surface.type === 'mars') {
          const terrain = fbm(u, v, 8, 4, 5, seed);
          const dust = fbm(u + terrain * 0.08, v, 16, 8, 3, seed + 19);
          let craterMod = 0;

          for (let i = 0; i < craters.length; i++) {
            const c = craters[i];
            let du = Math.abs(u - c.u);
            if (du > 0.5) du = 1 - du;
            const dv = v - c.v;
            const dist = Math.sqrt(du * du * 2.0 + dv * dv);
            if (dist < c.r * 1.25) {
              const t = dist / c.r;
              craterMod += t < 0.82 ? -(1 - t / 0.82) * 0.25 * c.depth : 0.1 * c.depth;
            }
          }

          if (lat > 0.91 + (dust - 0.5) * 0.05) {
            r = 228;
            g = 216;
            b = 205;
            bump = 0.65;
          } else {
            const blend = Math.max(0, Math.min(1, terrain * 0.72 + dust * 0.35 + craterMod));
            r = lerp(secRgb[0], accRgb[0], blend);
            g = lerp(secRgb[1], accRgb[1], blend);
            b = lerp(secRgb[2], accRgb[2], blend);
            bump = Math.max(0, Math.min(1, 0.5 + (terrain - 0.5) * 0.65 + craterMod));
          }
        } else if (surface.type === 'jupiter') {
          const turb = fbm(u, v, 8, 8, 4, seed) * 0.055;
          const fine = fbm(u * 1.4, v * 2.2, 16, 12, 3, seed + 31);
          const bandCoord = (v + turb) * Math.PI * 11;
          const zone = Math.sin(bandCoord) * 0.5 + 0.5;
          const belt = Math.cos(bandCoord * 1.7 + fine * 1.8) * 0.5 + 0.5;

          r = lerp(secRgb[0], accRgb[0], zone * 0.65 + belt * 0.35);
          g = lerp(secRgb[1], accRgb[1], zone * 0.65 + belt * 0.35);
          b = lerp(secRgb[2], accRgb[2], zone * 0.65 + belt * 0.35);

          // Great Red Spot
          const du = (u - 0.62) / 0.075;
          const dv = (v - 0.61) / 0.048;
          const spotDist = Math.sqrt(du * du + dv * dv);
          if (spotDist < 1.15) {
            const spotStrength = Math.pow(Math.max(0, 1 - spotDist / 1.15), 1.4);
            const swirl = Math.sin(spotDist * 9 + Math.atan2(dv, du) * 2) * 0.5 + 0.5;
            r = lerp(r, 198 + swirl * 24, spotStrength * 0.85);
            g = lerp(g, 92 + swirl * 22, spotStrength * 0.85);
            b = lerp(b, 62 + swirl * 14, spotStrength * 0.85);
          }

          // Polar darkening
          const poleTint = Math.pow(lat, 3.2) * 0.35;
          r = lerp(r, 98, poleTint);
          g = lerp(g, 92, poleTint);
          b = lerp(b, 86, poleTint);
          bump = 0.45 + zone * 0.18 + fine * 0.1;
        } else if (surface.type === 'saturn') {
          const turb = fbm(u, v, 6, 6, 3, seed) * 0.025;
          const band = Math.sin((v + turb) * Math.PI * 14) * 0.5 + 0.5;
          const soft = Math.cos((v - turb) * Math.PI * 6) * 0.5 + 0.5;
          const mix = band * 0.52 + soft * 0.48;

          r = lerp(secRgb[0], accRgb[0], mix);
          g = lerp(secRgb[1], accRgb[1], mix);
          b = lerp(secRgb[2], accRgb[2], mix);

          const poleDark = Math.pow(lat, 2.8) * 0.32;
          r = lerp(r, 126, poleDark);
          g = lerp(g, 118, poleDark);
          b = lerp(b, 102, poleDark);
          bump = 0.48 + band * 0.08;
        } else if (surface.type === 'neptune') {
          const turb = fbm(u, v, 6, 6, 4, seed) * 0.045;
          const band = Math.sin((v + turb) * Math.PI * 8.5) * 0.5 + 0.5;
          const streak = fbm(u, v * 3.0, 12, 8, 4, seed + 41);

          r = lerp(secRgb[0], baseRgb[0], band * 0.75 + 0.25);
          g = lerp(secRgb[1], baseRgb[1], band * 0.75 + 0.25);
          b = lerp(secRgb[2], baseRgb[2], band * 0.75 + 0.25);

          // High-altitude methane cirrus streaks
          if (streak > 0.66) {
            const wisp = Math.min(1, (streak - 0.66) * 4.5);
            r = lerp(r, accRgb[0], wisp * 0.65);
            g = lerp(g, accRgb[1], wisp * 0.65);
            b = lerp(b, accRgb[2], wisp * 0.65);
          }

          // Subtle dark storm vortex
          const du = (u - 0.36) / 0.068;
          const dv = (v - 0.56) / 0.042;
          const d = Math.sqrt(du * du + dv * dv);
          if (d < 1.0) {
            const s = (1 - d) * 0.55;
            r = lerp(r, 14, s);
            g = lerp(g, 28, s);
            b = lerp(b, 74, s);
          }

          bump = 0.46 + streak * 0.14;
        } else if (surface.type === 'pluto') {
          const frost = fbm(u, v, 8, 5, 5, seed);
          const detail = fbm(u, v, 20, 12, 3, seed + 23);
          let craterMod = 0;

          for (let i = 0; i < craters.length; i++) {
            const c = craters[i];
            let du = Math.abs(u - c.u);
            if (du > 0.5) du = 1 - du;
            const dv = v - c.v;
            const dist = Math.sqrt(du * du * 2.0 + dv * dv);
            if (dist < c.r * 1.2) {
              const t = dist / c.r;
              craterMod += t < 0.8 ? -(1 - t / 0.8) * 0.22 * c.depth : 0.08 * c.depth;
            }
          }

          // Dark reddish-brown tholin equatorial belt (Cthulhu Macula) + pale icy crust
          const blend = Math.max(0, Math.min(1, frost * 0.78 + detail * 0.26 + craterMod));
          r = lerp(secRgb[0], baseRgb[0], blend);
          g = lerp(secRgb[1], baseRgb[1], blend);
          b = lerp(secRgb[2], baseRgb[2], blend);

          // Iconic pale nitrogen-ice plain (Tombaugh Regio heart-inspired basin)
          const hx = (u - 0.52) / 0.11;
          const hy = -(v - 0.48) / 0.12;
          const heartEq = Math.pow(hx * hx + hy * hy - 0.65, 3) - hx * hx * hy * hy * hy;
          if (heartEq < 0.08) {
            const heartMix = Math.max(0, Math.min(1, (0.08 - heartEq) * 2.4));
            r = lerp(r, accRgb[0], heartMix * 0.88);
            g = lerp(g, accRgb[1], heartMix * 0.88);
            b = lerp(b, accRgb[2], heartMix * 0.88);
          }

          bump = Math.max(0, Math.min(1, 0.5 + (frost - 0.5) * 0.45 + craterMod * 0.9));
        }

        const idx = (y * width + x) * 4;
        albedoImg.data[idx] = clampByte(r);
        albedoImg.data[idx + 1] = clampByte(g);
        albedoImg.data[idx + 2] = clampByte(b);
        albedoImg.data[idx + 3] = 255;

        const bVal = clampByte(bump * 255);
        bumpImg.data[idx] = bVal;
        bumpImg.data[idx + 1] = bVal;
        bumpImg.data[idx + 2] = bVal;
        bumpImg.data[idx + 3] = 255;
      }
    }

    albedoCtx.putImageData(albedoImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);

    if (nightCtx && nightImg) {
      nightCtx.putImageData(nightImg, 0, 0);
      // Warm home pinpoint glow highlighting Chennai (~13.08°N, 80.27°E)
      const cx = width * 0.722;
      const cy = height * 0.427;
      const glow = nightCtx.createRadialGradient(cx, cy, 0.5, cx, cy, width * 0.022);
      glow.addColorStop(0, 'rgba(255, 240, 198, 1)');
      glow.addColorStop(0.32, 'rgba(255, 201, 120, 0.85)');
      glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
      nightCtx.fillStyle = glow;
      nightCtx.beginPath();
      nightCtx.arc(cx, cy, width * 0.022, 0, Math.PI * 2);
      nightCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.needsUpdate = true;

  const cloudMap = surface.hasClouds
    ? buildCloudTexture(width, height)
    : undefined;

  let nightMap: THREE.CanvasTexture | undefined;
  if (nightCanvas) {
    nightMap = new THREE.CanvasTexture(nightCanvas);
    nightMap.wrapS = THREE.RepeatWrapping;
    nightMap.wrapT = THREE.ClampToEdgeWrapping;
    nightMap.colorSpace = THREE.SRGBColorSpace;
    nightMap.needsUpdate = true;
  }

  const ringMap = surface.hasRings
    ? buildRingTexture(
        surface.ringColorInner ?? '#D8C092',
        surface.ringColorOuter ?? '#8C7858',
      )
    : undefined;

  return {
    map,
    bumpMap,
    cloudMap,
    nightMap,
    ringMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      cloudMap?.dispose();
      nightMap?.dispose();
      ringMap?.dispose();
    },
  };
}
