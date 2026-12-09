export const SUN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vNormal = normalize(normal);
    vPosition = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const SUN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec3(0.12, -0.09, 0.17);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 nPos = normalize(vPosition);
    float t = uTime * 0.16;

    float q = fbm(nPos * 3.1 + vec3(t, -t * 0.6, t * 0.4));
    float gran = fbm(nPos * 6.4 + vec3(-t * 0.5, q * 1.4, t * 0.7));
    float energy = clamp(q * 0.65 + gran * 0.55, 0.0, 1.0);

    vec3 deepSolar = vec3(0.86, 0.31, 0.05);
    vec3 warmGold = vec3(1.0, 0.74, 0.34);
    vec3 brightCore = vec3(1.0, 0.96, 0.84);

    vec3 color = mix(deepSolar, warmGold, smoothstep(0.22, 0.68, energy));
    color = mix(color, brightCore, smoothstep(0.62, 0.94, energy));

    float fresnel = pow(1.0 - max(dot(vWorldNormal, vViewDir), 0.0), 2.4);
    color += vec3(1.0, 0.82, 0.48) * fresnel * 0.72;

    gl_FragColor = vec4(color * uIntensity, 1.0);
  }
`;

export const CORONA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const CORONA_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float rim = max(0.0, dot(-vNormal, vViewDir));
    float glow = pow(rim, 3.2) * uOpacity;
    gl_FragColor = vec4(uColor, glow);
  }
`;

export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform vec3 uSunPosition;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec3 lightDir = normalize(uSunPosition - vWorldPos);
    float sunFacing = smoothstep(-0.35, 0.75, dot(vWorldNormal, lightDir));
    float fresnel = pow(1.0 - max(dot(vWorldNormal, vViewDir), 0.0), 3.1);
    float alpha = fresnel * (0.22 + 0.78 * sunFacing) * uIntensity;
    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.92));
  }
`;

export const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float twinkle = mix(0.76 + 0.24 * sin(uTime * 1.15 + aPhase), 0.92, uReducedMotion);
    vAlpha = twinkle;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (210.0 / -mvPosition.z), 1.0, 9.5);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);
    if (dist > 0.5) discard;
    float core = smoothstep(0.5, 0.04, dist);
    float alpha = pow(core, 1.9) * vAlpha;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export const MILKYWAY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;

  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const MILKYWAY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(0.31, -0.17, 0.23);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);

    // Tilted galactic plane normal
    vec3 planeNormal = normalize(vec3(0.34, 0.86, -0.38));
    float lat = dot(d, planeNormal);
    float band = exp(-lat * lat * 26.0);
    float wideHalo = exp(-lat * lat * 5.8);

    // Galactic core direction along the band
    vec3 coreDir = normalize(vec3(-0.68, 0.08, -0.73));
    float coreFocus = pow(max(0.0, dot(d, coreDir) * 0.5 + 0.5), 3.4);

    float clouds = fbm(d * 4.8);
    float fineCloud = fbm(d * 10.5 + vec3(clouds * 1.4));
    float dustLane = smoothstep(0.42, 0.72, fbm(d * 8.2 + vec3(2.4, -1.1, 0.7)));

    float structure = band * (0.45 + 0.85 * clouds) * (1.0 - 0.58 * dustLane * band);
    float nebula = wideHalo * fineCloud * 0.36;

    vec3 deepSapphire = vec3(0.055, 0.105, 0.215);
    vec3 cosmicBlue = vec3(0.14, 0.24, 0.42);
    vec3 warmCore = vec3(0.36, 0.27, 0.19);
    vec3 faintViolet = vec3(0.16, 0.14, 0.27);

    vec3 color = mix(deepSapphire, cosmicBlue, fineCloud);
    color = mix(color, faintViolet, smoothstep(0.52, 0.82, clouds) * 0.45);
    color = mix(color, warmCore, coreFocus * band * 0.72);

    float alpha = clamp(structure * 0.42 + nebula * 0.24 + coreFocus * band * 0.16, 0.0, 0.52);
    gl_FragColor = vec4(color, alpha);
  }
`;

export const ACCRETION_DISK_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ACCRETION_DISK_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReducedMotion;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.1 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float r = vUv.x; // 0 = inner ISCO, 1 = outer disk
    float angle = atan(vLocalPos.y, vLocalPos.x);
    float t = mix(uTime * 0.42, 0.0, uReducedMotion);

    // Keplerian differential swirl: inner plasma orbits faster
    float swirl = angle + t * (2.2 / (0.35 + r)) + r * 5.2;
    float rings = sin(r * 46.0 - t * 1.4) * 0.5 + 0.5;
    float filaments = fbm(vec2(cos(swirl) * 2.4 + r * 3.5, sin(swirl) * 2.4 + r * 3.5));

    // Smooth inner photon-ring cutoff and outer dissipation
    float innerEdge = smoothstep(0.0, 0.09, r);
    float outerEdge = pow(1.0 - smoothstep(0.18, 1.0, r), 1.65);

    // Subtle relativistic Doppler beaming (one side slightly brighter)
    float doppler = 0.82 + 0.34 * cos(angle - 0.65);

    vec3 whiteHot = vec3(1.0, 0.96, 0.86);
    vec3 solarAmber = vec3(1.0, 0.69, 0.30);
    vec3 deepEmber = vec3(0.68, 0.24, 0.06);

    vec3 color = mix(whiteHot, solarAmber, smoothstep(0.04, 0.38, r));
    color = mix(color, deepEmber, smoothstep(0.42, 0.92, r));

    float density = (0.48 + 0.52 * filaments) * (0.72 + 0.28 * rings);
    float innerFlare = exp(-r * 14.0) * 1.15;
    vec3 finalColor = (color * density + whiteHot * innerFlare) * doppler * 1.25;
    float alpha = clamp((innerEdge * outerEdge * density + innerFlare * 0.65) * 0.96, 0.0, 1.0);

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export const BLACKHOLE_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const BLACKHOLE_HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReducedMotion;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float dist = length(p);

    // Event horizon shadow radius around 0.31 in billboard UV space
    float shadowRadius = 0.305;

    // Razor-sharp incandescent photon ring hugging the black shadow
    float photonRing = exp(-pow((dist - shadowRadius) * 26.0, 2.0));

    // Gravitationally lensed upper & lower luminous arches (Interstellar-inspired Einstein warp)
    float archBand = exp(-pow((dist - 0.39) * 9.5, 2.0));
    float verticalEmphasis = pow(abs(p.y) / max(dist, 0.001), 1.25);
    float lensedArches = archBand * (0.28 + 0.88 * verticalEmphasis);

    // Soft outer golden gravitational scatter glow
    float outerGlow = exp(-pow(max(0.0, dist - shadowRadius) * 3.8, 1.45)) * 0.36;

    // Subtle shimmer along the lensed light arch
    float angle = atan(p.y, p.x);
    float t = mix(uTime * 0.55, 0.0, uReducedMotion);
    float shimmer = 0.88 + 0.12 * sin(angle * 4.0 + t);

    // Keep interior strictly transparent so the black shadow core stays pitch black
    float outsideShadow = smoothstep(shadowRadius - 0.025, shadowRadius + 0.012, dist);

    vec3 innerGold = vec3(1.0, 0.94, 0.80);
    vec3 amberHalo = vec3(1.0, 0.64, 0.25);

    vec3 color = mix(amberHalo, innerGold, clamp(photonRing * 0.9 + lensedArches * 0.45, 0.0, 1.0));
    float intensity = (photonRing * 1.15 + lensedArches * 0.72 * shimmer + outerGlow) * outsideShadow;

    // Fade cleanly before quad edge so no square boundary ever shows
    float edgeFade = 1.0 - smoothstep(0.72, 1.0, dist);
    float alpha = clamp(intensity * edgeFade, 0.0, 1.0);

    gl_FragColor = vec4(color * 1.18, alpha);
  }
`;

export const SOLAR_FLARE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SOLAR_FLARE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;

    // Razor-thin horizontal 70mm anamorphic streak
    float horizMain = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 2.6);
    float horizSoft = exp(-abs(p.y) * 9.5) * exp(-abs(p.x) * 3.8) * 0.35;

    // Subtle vertical cross-halation near core
    float coreGlow = exp(-dot(p, p) * 9.0) * 0.42;

    // Warm golden inner streak blending subtly into cool anamorphic cyan toward tips
    vec3 warmCore = vec3(1.0, 0.86, 0.58);
    vec3 coolTip = vec3(0.45, 0.75, 1.0);
    vec3 color = mix(warmCore, coolTip, smoothstep(0.18, 0.85, abs(p.x)));

    float edgeMask = (1.0 - smoothstep(0.78, 1.0, abs(p.x))) * (1.0 - smoothstep(0.78, 1.0, abs(p.y)));
    float alpha = clamp((horizMain * 0.62 + horizSoft + coreGlow) * edgeMask * uOpacity, 0.0, 0.85);

    gl_FragColor = vec4(color * 1.15, alpha);
  }
`;

export const EARTH_NIGHT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const EARTH_NIGHT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uNightMap;
  uniform vec3 uSunPosition;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 lightDir = normalize(uSunPosition - vWorldPos);
    float sunDot = dot(vWorldNormal, lightDir);
    // Completely invisible on sunlit day side; illuminates smoothly past the terminator into night
    float nightMask = smoothstep(0.14, -0.24, sunDot);
    vec4 lights = texture2D(uNightMap, vUv);
    float alpha = lights.a * nightMask;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(lights.rgb * 1.35, alpha);
  }
`;
