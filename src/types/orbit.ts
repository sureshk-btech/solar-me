export type CelestialBodyId = string;

export type SurfaceType =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'neptune'
  | 'pluto';

export interface MoonConfig {
  id: string;
  name: string;
  distanceMultiplier: number;
  size: number;
  orbitSpeed: number;
  inclination: number;
  initialAngle: number;
  color: string;
}

export interface SurfaceConfig {
  type: SurfaceType;
  baseColor: string;
  secondaryColor: string;
  accentColor: string;
  atmosphereColor: string;
  atmosphereIntensity: number;
  roughness: number;
  metalness: number;
  hasClouds?: boolean;
  hasNightLights?: boolean;
  hasSatellite?: boolean;
  asteroidFlow?: 'rocky' | 'icy';
  moons?: MoonConfig[];
  hasRings?: boolean;
  ringInnerScale?: number;
  ringOuterScale?: number;
  ringColorInner?: string;
  ringColorOuter?: string;
}

export interface MobileCameraConfig {
  elevationAngleDeg: number;
  azimuthOffset?: number;
  fillRatio: number;
  visualRadiusMultiplier: number;
}

export interface CameraConfig {
  distanceMultiplier: number;
  elevation: number;
  azimuthOffset: number;
  panelSide: 'right' | 'left';
  targetOffsetX: number;
  mobile?: MobileCameraConfig;
}

export interface AnimationConfig {
  transitionDuration: number;
  hoverScale: number;
  ambientPulse: number;
}

export interface PlanetContent {
  headline: string;
  quote: string;
  supportingCopy: string;
  sectionRole: string;
  coordinates?: string;
  recentWorkTitle?: string;
  highlights?: string[];
  highlightLabel?: string;
  atmosphereNote?: string;
  showEducation?: boolean;
  showContact?: boolean;
  showSocial?: boolean;
  minimal?: boolean;
  cinematicMood?: boolean;
}

export interface CelestialBodyConfig {
  id: CelestialBodyId;
  name: string;
  navigationLabel: string;
  shortDescription: string;
  isStar?: boolean;
  orbitRadius: number;
  initialAngle: number;
  orbitSpeed: number;
  orbitInclination: number;
  size: number;
  axialTilt: number;
  rotationSpeed: number;
  accentColor: string;
  backgroundTint: string;
  surface: SurfaceConfig;
  camera: CameraConfig;
  animation: AnimationConfig;
  content: PlanetContent;
}

export interface SiteConfig {
  title: string;
  subtitle: string;
  primaryTagline: string;
  supportingCopy: string;
  philosophy: string;
  intro: {
    durationMs: number;
    prompt: string;
    skipLabel: string;
    replayLabel: string;
  };
  navigation: {
    overviewLabel: string;
    returnLabel: string;
    exploreLabel: string;
    soundOnLabel: string;
    soundOffLabel: string;
    contactShortcutLabel: string;
    sunShortcutLabel: string;
    previousLabel: string;
    nextLabel: string;
    keyboardHint: string;
  };
  overviewCamera: {
    position: [number, number, number];
    mobilePosition: [number, number, number];
    target: [number, number, number];
    fov: number;
  };
  contact: {
    formTitle: string;
    formSubtitle: string;
    fields: {
      name: { label: string; placeholder: string };
      email: { label: string; placeholder: string };
      subject: { label: string; placeholder: string };
      message: { label: string; placeholder: string };
    };
    submitLabel: string;
    submittingLabel: string;
    successTitle: string;
    successMessage: string;
    sendAnotherLabel: string;
    errorFallback: string;
  };
}

export interface ProfileConfig {
  name: string;
  role: string;
  location: string;
  coordinates: string;
  recentWorkTitle: string;
  skills: string[];
}

export interface SocialLinkConfig {
  id: string;
  platform: 'linkedin' | 'github' | 'instagram' | 'x' | 'email' | string;
  label: string;
  url: string;
  handle?: string;
}

export interface EducationConfig {
  degree: string;
  institution: string;
  graduationYear: string;
}

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
}

export interface ContactResponse {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
}
