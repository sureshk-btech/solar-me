import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CelestialBodyConfig, SiteConfig } from '../types/orbit';

interface UseCameraTransitionOptions {
  activePlanet: CelestialBodyConfig | null;
  overviewCamera: SiteConfig['overviewCamera'];
  overviewResetKey: number;
  bodyPositionsRef: React.MutableRefObject<Record<string, THREE.Vector3>>;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  flightIntensityRef: React.MutableRefObject<number>;
  introProgress: number;
  introComplete: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isSheetMinimized: boolean;
  reducedMotion: boolean;
  onTransitionStateChange?: (isTransitioning: boolean) => void;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function computePlanetFraming(
  planet: CelestialBodyConfig,
  bodyPos: THREE.Vector3,
  isCompact: boolean,
  aspect: number,
  fovDeg: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
) {
  const desktopDistance = planet.size * planet.camera.distanceMultiplier;

  // Frame from a sunlit three-quarter angle (~65% illuminated disk, 35% dramatic terminator)
  let dir: THREE.Vector3;
  const activeAzimuth =
    isCompact && planet.camera.mobile?.azimuthOffset !== undefined
      ? planet.camera.mobile.azimuthOffset
      : planet.camera.azimuthOffset;

  if (planet.isStar) {
    dir = new THREE.Vector3(isCompact ? 0.38 : 0.35, 0, 1).normalize();
  } else {
    // Point roughly sunward + azimuth offset so the camera views the sunlit face & atmospheric crescent
    const sunwardAngle = Math.atan2(-bodyPos.z, -bodyPos.x);
    const viewAngle = sunwardAngle + 0.72 + activeAzimuth * 0.45;
    dir = new THREE.Vector3(Math.cos(viewAngle), 0, Math.sin(viewAngle)).normalize();
  }

  if (isCompact) {
    const mobileCfg = planet.camera.mobile;
    const elevationDeg = mobileCfg?.elevationAngleDeg ?? (planet.surface.hasRings ? 28 : 22);
    const fillRatio = mobileCfg?.fillRatio ?? (planet.surface.hasRings ? 0.8 : 0.55);
    const visualRadiusMult =
      mobileCfg?.visualRadiusMultiplier ?? (planet.surface.hasRings ? 2.42 : 1.12);

    const safeAspect = Math.max(0.4, aspect);
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const tanHalfH = tanHalfV * safeAspect;
    const pitchRad = THREE.MathUtils.degToRad(elevationDeg);

    const visualRadius = planet.size * visualRadiusMult;
    const verticalHalfExtent = planet.surface.hasRings
      ? Math.max(planet.size * 1.18, visualRadius * Math.sin(pitchRad) * 1.12)
      : visualRadius;

    // Fit both horizontal screen width and the open upper sky stage above the compact bottom card
    const dWidth = visualRadius / (fillRatio * tanHalfH);
    const dHeight = verticalHalfExtent / (0.34 * tanHalfV);
    const distance = Math.max(dWidth, dHeight, desktopDistance * 1.15);

    const horizDist = distance * Math.cos(pitchRad);
    const vertDist = distance * Math.sin(pitchRad);

    outPos.copy(bodyPos).addScaledVector(dir, horizDist);
    outPos.y += vertDist;

    // Keep OrbitControls target on the planet's exact center; vertical stage framing uses camera.setViewOffset
    outTarget.copy(bodyPos);
    return;
  }

  // Desktop framing: planet gracefully offset beside the right-hand editorial sheet
  outPos.copy(bodyPos).addScaledVector(dir, desktopDistance);
  outPos.y += planet.camera.elevation;

  const forward = new THREE.Vector3().subVectors(bodyPos, outPos).normalize();
  const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();

  outTarget.copy(bodyPos);
  const offsetSign = planet.camera.panelSide === 'right' ? 1 : -1;
  outTarget.addScaledVector(right, planet.camera.targetOffsetX * offsetSign);
}

export function useCameraTransition({
  activePlanet,
  overviewCamera,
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
}: UseCameraTransitionOptions) {
  const { camera, size } = useThree();
  const isCompact = isMobile || isTablet;

  const isAnimatingRef = useRef(false);
  const elapsedRef = useRef(0);
  const durationRef = useRef(2.4);

  const startPosRef = useRef(new THREE.Vector3());
  const startTargetRef = useRef(new THREE.Vector3());
  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const currentTargetRef = useRef(new THREE.Vector3(...overviewCamera.target));
  const lastTrackedBodyPosRef = useRef<THREE.Vector3 | null>(null);
  const bodyDeltaRef = useRef(new THREE.Vector3());

  const introStartPos = useRef(new THREE.Vector3(0, 1.6, 6.8));
  const pointerOffsetRef = useRef({ x: 0, y: 0 });
  const prevTargetKeyRef = useRef<string | null>(null);
  const prevIntroCompleteRef = useRef<boolean>(introComplete);
  const prevResetKeyRef = useRef<number>(overviewResetKey);
  const prevCompactRef = useRef<boolean>(isCompact);
  const viewOffsetFractionRef = useRef(0);
  const appliedViewOffsetRef = useRef({ w: 0, h: 0, offsetY: 0, active: false });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      pointerOffsetRef.current.x = nx;
      pointerOffsetRef.current.y = ny;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useEffect(() => {
    return () => {
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.clearViewOffset();
      }
    };
  }, [camera]);

  useEffect(() => {
    const nextKey = activePlanet ? activePlanet.id : '__overview__';
    const introJustFinished = !prevIntroCompleteRef.current && introComplete;
    const explicitOverviewReset = prevResetKeyRef.current !== overviewResetKey;
    const layoutModeChanged = prevCompactRef.current !== isCompact && Boolean(activePlanet);
    prevIntroCompleteRef.current = introComplete;
    prevResetKeyRef.current = overviewResetKey;
    prevCompactRef.current = isCompact;

    if (prevTargetKeyRef.current === null) {
      prevTargetKeyRef.current = nextKey;
      if (!activePlanet && !introComplete) return;
      if (!activePlanet && introComplete && !introJustFinished && !explicitOverviewReset) return;
    }

    if (
      prevTargetKeyRef.current === nextKey &&
      !introJustFinished &&
      !explicitOverviewReset &&
      !layoutModeChanged
    ) {
      return;
    }

    prevTargetKeyRef.current = nextKey;
    lastTrackedBodyPosRef.current = null;
    startPosRef.current.copy(camera.position);
    if (controlsRef.current) {
      startTargetRef.current.copy(controlsRef.current.target);
    } else {
      startTargetRef.current.copy(currentTargetRef.current);
    }

    elapsedRef.current = 0;
    durationRef.current = reducedMotion
      ? 0.3
      : layoutModeChanged
        ? 0.75
        : introJustFinished && !activePlanet
          ? 1.15
          : explicitOverviewReset && !activePlanet
            ? 1.5
            : activePlanet
              ? activePlanet.animation.transitionDuration
              : 2.35;
    isAnimatingRef.current = true;
    onTransitionStateChange?.(true);
  }, [activePlanet, camera, controlsRef, introComplete, isCompact, onTransitionStateChange, overviewResetKey, reducedMotion]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;

    // Smooth vertical projection offset on mobile/tablet so planets sit dead-center
    // in the open sky above the bottom story card while still orbiting around their true center
    if (camera instanceof THREE.PerspectiveCamera && size.width > 0 && size.height > 0) {
      const targetFraction =
        isCompact && activePlanet && !isSheetMinimized ? (isMobile ? 0.21 : 0.2) : 0;

      if (reducedMotion) {
        viewOffsetFractionRef.current = targetFraction;
      } else {
        const blend = 1 - Math.exp(-dt * 5.2);
        viewOffsetFractionRef.current +=
          (targetFraction - viewOffsetFractionRef.current) * blend;
        if (Math.abs(targetFraction - viewOffsetFractionRef.current) < 0.0006) {
          viewOffsetFractionRef.current = targetFraction;
        }
      }

      const nextOffsetY = viewOffsetFractionRef.current * size.height;
      const last = appliedViewOffsetRef.current;

      if (Math.abs(nextOffsetY) < 0.25) {
        if (last.active) {
          camera.clearViewOffset();
          last.active = false;
          last.offsetY = 0;
          last.w = size.width;
          last.h = size.height;
        }
      } else if (
        !last.active ||
        last.w !== size.width ||
        last.h !== size.height ||
        Math.abs(last.offsetY - nextOffsetY) >= 0.25
      ) {
        camera.setViewOffset(size.width, size.height, 0, nextOffsetY, size.width, size.height);
        last.active = true;
        last.offsetY = nextOffsetY;
        last.w = size.width;
        last.h = size.height;
      }
    }

    const overviewPosTuple = isCompact
      ? overviewCamera.mobilePosition
      : overviewCamera.position;
    const overviewPos = new THREE.Vector3(...overviewPosTuple);
    const overviewTarget = new THREE.Vector3(...overviewCamera.target);

    // Phase 1: Intro camera pullback from the emerging Sun to the solar system vista
    if (!introComplete && !activePlanet) {
      const eased = easeInOutCubic(Math.max(0, Math.min(1, introProgress)));
      camera.position.lerpVectors(introStartPos.current, overviewPos, eased);
      currentTargetRef.current.lerpVectors(new THREE.Vector3(0, 0, 0), overviewTarget, eased);
      camera.lookAt(currentTargetRef.current);
      if (controls) {
        controls.target.copy(currentTargetRef.current);
        controls.enabled = false;
        controls.update();
      }
      return;
    }

    // Compute live destination position and target
    if (activePlanet) {
      const liveBodyPos =
        bodyPositionsRef.current[activePlanet.id] ?? new THREE.Vector3(activePlanet.orbitRadius, 0, 0);
      const viewportAspect = size.height > 0 ? size.width / size.height : 1;
      const fovDeg =
        camera instanceof THREE.PerspectiveCamera ? camera.fov : overviewCamera.fov;
      computePlanetFraming(
        activePlanet,
        liveBodyPos,
        isCompact,
        viewportAspect,
        fovDeg,
        desiredPosRef.current,
        desiredTargetRef.current,
      );
    } else {
      desiredPosRef.current.copy(overviewPos);
      desiredTargetRef.current.copy(overviewTarget);
    }

    // Phase 2: Active cinematic transition flight
    if (isAnimatingRef.current) {
      elapsedRef.current += dt;
      const rawT = Math.min(1, elapsedRef.current / durationRef.current);
      const t = easeInOutCubic(rawT);

      const flightDist = startPosRef.current.distanceTo(desiredPosRef.current);
      flightIntensityRef.current = reducedMotion
        ? 0
        : Math.sin(rawT * Math.PI) * THREE.MathUtils.clamp((flightDist - 4) / 26, 0, 1);

      camera.position.lerpVectors(startPosRef.current, desiredPosRef.current, t);

      // Gentle cinematic arc so flights sweep smoothly above the ecliptic plane
      if (!reducedMotion) {
        const arcLift = Math.sin(rawT * Math.PI) * (activePlanet ? 2.4 : 3.2);
        camera.position.y += arcLift;
      }

      currentTargetRef.current.lerpVectors(
        startTargetRef.current,
        desiredTargetRef.current,
        t,
      );

      if (controls) {
        controls.enabled = false;
        controls.target.copy(currentTargetRef.current);
        controls.update();
      } else {
        camera.lookAt(currentTargetRef.current);
      }

      if (rawT >= 1) {
        isAnimatingRef.current = false;
        flightIntensityRef.current = 0;
        if (activePlanet) {
          const arrivedPos =
            bodyPositionsRef.current[activePlanet.id] ??
            new THREE.Vector3(activePlanet.orbitRadius, 0, 0);
          lastTrackedBodyPosRef.current = arrivedPos.clone();
        }
        onTransitionStateChange?.(false);
        if (controls) {
          controls.enabled = true;
        }
      }
      return;
    }

    flightIntensityRef.current = 0;

    // Phase 3: Post-arrival free 360° planet inspection (rides seamlessly with orbital drift)
    if (activePlanet) {
      const liveBodyPos =
        bodyPositionsRef.current[activePlanet.id] ??
        new THREE.Vector3(activePlanet.orbitRadius, 0, 0);

      if (!lastTrackedBodyPosRef.current) {
        lastTrackedBodyPosRef.current = liveBodyPos.clone();
      } else {
        bodyDeltaRef.current.subVectors(liveBodyPos, lastTrackedBodyPosRef.current);
        lastTrackedBodyPosRef.current.copy(liveBodyPos);

        // Shift both camera and target by the planet's tiny orbital step while preserving the user's custom 360° drag angle
        camera.position.add(bodyDeltaRef.current);
        if (controls) {
          controls.target.add(bodyDeltaRef.current);
        } else {
          currentTargetRef.current.add(bodyDeltaRef.current);
        }
      }

      if (controls) {
        controls.enabled = true;
        controls.update();
      } else {
        camera.lookAt(currentTargetRef.current);
      }
    } else {
      // Overview mode: allow visitor OrbitControls drag/zoom + ultra-subtle pointer drift
      if (controls) {
        controls.enabled = true;
        if (!reducedMotion && !isCompact) {
          const targetX = overviewTarget.x + pointerOffsetRef.current.x * 0.55;
          const targetY = overviewTarget.y - pointerOffsetRef.current.y * 0.35;
          controls.target.x += (targetX - controls.target.x) * Math.min(1, dt * 1.6);
          controls.target.y += (targetY - controls.target.y) * Math.min(1, dt * 1.6);
        }
        controls.update();
      }
    }
  });
}
