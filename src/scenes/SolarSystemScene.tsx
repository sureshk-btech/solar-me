import { Component, useRef, useState, type ReactNode } from 'react';
import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CinemaOptics } from '../components/SolarSystem/CinemaOptics';
import { SolarSystem } from '../components/SolarSystem/SolarSystem';
import { WarpStreaks } from '../components/SolarSystem/WarpStreaks';
import { useCameraTransition } from '../hooks/useCameraTransition';
import type { CelestialBodyConfig, SiteConfig } from '../types/orbit';
import { detectWebGLSupport } from '../utils/validation';

interface SolarSystemSceneProps {
  bodies: CelestialBodyConfig[];
  site: SiteConfig;
  activePlanet: CelestialBodyConfig | null;
  overviewResetKey: number;
  hoveredId: string | null;
  introProgress: number;
  introComplete: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isSheetMinimized: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onTransitionStateChange?: (isTransitioning: boolean) => void;
}

interface SceneRigProps {
  bodies: CelestialBodyConfig[];
  site: SiteConfig;
  activePlanet: CelestialBodyConfig | null;
  overviewResetKey: number;
  hoveredId: string | null;
  introProgress: number;
  introComplete: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isSheetMinimized: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onTransitionStateChange?: (isTransitioning: boolean) => void;
}

function SceneRig({
  bodies,
  site,
  activePlanet,
  overviewResetKey,
  hoveredId,
  introProgress,
  introComplete,
  reducedMotion,
  isMobile,
  isTablet,
  isSheetMinimized,
  onSelect,
  onHover,
  onTransitionStateChange,
}: SceneRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const bodyPositionsRef = useRef<Record<string, THREE.Vector3>>({});
  const flightIntensityRef = useRef(0);
  const isCompact = isMobile || isTablet;

  useCameraTransition({
    activePlanet,
    overviewCamera: site.overviewCamera,
    overviewResetKey,
    bodyPositionsRef,
    controlsRef,
    flightIntensityRef,
    introProgress,
    introComplete,
    isMobile,
    isTablet,
    isSheetMinimized,
    reducedMotion,
    onTransitionStateChange,
  });

  const minDistance = activePlanet
    ? activePlanet.size * (activePlanet.surface.hasRings ? 3.2 : 2.15)
    : 12;
  const maxDistance = activePlanet
    ? isCompact
      ? Math.max(24, activePlanet.size * (activePlanet.surface.hasRings ? 32 : 22))
      : Math.max(12, activePlanet.size * 9.5)
    : 90;
  const minPolarAngle = activePlanet ? 0.14 : 0.28;
  const maxPolarAngle = activePlanet ? Math.PI - 0.14 : Math.PI / 2 - 0.06;

  return (
    <>
      <color attach="background" args={['#03050B']} />
      <fogExp2 attach="fog" args={['#03050B', 0.003]} />

      <SolarSystem
        bodies={bodies}
        activeId={activePlanet?.id ?? null}
        hoveredId={hoveredId}
        introProgress={introProgress}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
        onSelect={onSelect}
        onHover={onHover}
        bodyPositionsRef={bodyPositionsRef}
      />

      <WarpStreaks
        flightIntensityRef={flightIntensityRef}
        isMobile={isMobile}
        reducedMotion={reducedMotion}
      />

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableDamping
        dampingFactor={0.055}
        rotateSpeed={0.58}
        zoomSpeed={0.7}
        minDistance={minDistance}
        maxDistance={maxDistance}
        minPolarAngle={minPolarAngle}
        maxPolarAngle={maxPolarAngle}
      />

      <CinemaOptics enabled={!isMobile} />
    </>
  );
}

interface FallbackProps {
  bodies: CelestialBodyConfig[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

function WebGLFallback({ bodies, activeId, onSelect }: FallbackProps) {
  return (
    <div className="webgl-fallback" role="region" aria-label="Interactive orbital map">
      <div className="webgl-fallback__orbits">
        {bodies.map((body, idx) => {
          const isActive = activeId === body.id;
          return (
            <button
              key={body.id}
              type="button"
              className={`webgl-fallback__body ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelect(body.id)}
              style={{
                ['--planet-accent' as string]: body.accentColor,
                ['--orbit-index' as string]: idx,
              }}
            >
              <span
                className="webgl-fallback__orb"
                style={{
                  background: `radial-gradient(circle at 32% 32%, ${body.surface.accentColor}, ${body.surface.baseColor} 68%, ${body.surface.secondaryColor})`,
                  boxShadow: `0 0 24px ${body.accentColor}44`,
                }}
              />
              <span className="webgl-fallback__label">{body.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function SolarSystemScene(props: SolarSystemSceneProps) {
  const [webglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);

  const fallback = (
    <WebGLFallback
      bodies={props.bodies}
      activeId={props.activePlanet?.id ?? null}
      onSelect={props.onSelect}
    />
  );

  if (!webglAvailable || contextLost) {
    return fallback;
  }

  const initialPos =
    props.introComplete
      ? props.isMobile || props.isTablet
        ? props.site.overviewCamera.mobilePosition
        : props.site.overviewCamera.position
      : ([0, 1.6, 6.8] as [number, number, number]);

  return (
    <div
      className="canvas-stage"
      role="region"
      aria-label="Interactive 3D solar system canvas"
    >
      <CanvasErrorBoundary fallback={fallback}>
        <Canvas
          dpr={props.isMobile ? [1, 1.5] : [1, 2]}
          camera={{
            position: initialPos,
            fov: props.site.overviewCamera.fov,
            near: 0.25,
            far: 520,
          }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (event) => {
              event.preventDefault();
              setContextLost(true);
            });
          }}
          onPointerMissed={() => {
            props.onHover(null);
          }}
        >
          <SceneRig {...props} />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
