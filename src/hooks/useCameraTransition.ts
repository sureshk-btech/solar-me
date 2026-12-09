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
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
) {
  const distance = planet.size * planet.camera.distanceMultiplier * (isCompact ? 1.38 : 1);
  const elevation = planet.camera.elevation * (isCompact ? 1.25 : 1);

  // Frame from a sunlit three-quarter angle (~65% illuminated disk, 35% dramatic terminator)
  let dir: THREE.Vector3;
  if (planet.isStar) {
    dir = new THREE.Vector3(0.35, 0.14, 1).normalize();
  } else {
    // Point roughly sunward + azimuth offset so the camera views the sunlit face & atmospheric crescent
    const sunwardAngle = Math.atan2(-bodyPos.z, -bodyPos.x);
    const viewAngle = sunwardAngle + 0.72 + planet.camera.azimuthOffset * 0.45;
    dir = new THREE.Vector3(Math.cos(viewAngle), 0, Math.sin(viewAngle)).normalize();
  }

  outPos.copy(bodyPos).addScaledVector(dir, distance);
  outPos.y += elevation;

  // Compute camera-right vector so the planet sits gracefully beside the floating story sheet
  const forward = new THREE.Vector3().subVectors(bodyPos, outPos).normalize();
  const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();

  outTarget.copy(bodyPos);
  if (isCompact) {
    // Frame planet cleanly in upper 44% on mobile/tablet so bottom drawer never hides it
    outTarget.y -= planet.size * (planet.surface.hasRings ? 1.35 : 1.05);
  } else {
    const offsetSign = planet.camera.panelSide === 'right' ? 1 : -1;
    outTarget.addScaledVector(right, planet.camera.targetOffsetX * offsetSign);
  }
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
  reducedMotion,
  onTransitionStateChange,
}: UseCameraTransitionOptions) {
  const { camera } = useThree();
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
    const nextKey = activePlanet ? activePlanet.id : '__overview__';
    const introJustFinished = !prevIntroCompleteRef.current && introComplete;
    const explicitOverviewReset = prevResetKeyRef.current !== overviewResetKey;
    prevIntroCompleteRef.current = introComplete;
    prevResetKeyRef.current = overviewResetKey;

    if (prevTargetKeyRef.current === null) {
      prevTargetKeyRef.current = nextKey;
      if (!activePlanet && !introComplete) return;
      if (!activePlanet && introComplete && !introJustFinished && !explicitOverviewReset) return;
    }

    if (prevTargetKeyRef.current === nextKey && !introJustFinished && !explicitOverviewReset) {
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
      : introJustFinished && !activePlanet
        ? 1.15
        : explicitOverviewReset && !activePlanet
          ? 1.5
          : activePlanet
            ? activePlanet.animation.transitionDuration
            : 2.35;
    isAnimatingRef.current = true;
    onTransitionStateChange?.(true);
  }, [activePlanet, camera, controlsRef, introComplete, onTransitionStateChange, overviewResetKey, reducedMotion]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;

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
      computePlanetFraming(
        activePlanet,
        liveBodyPos,
        isCompact,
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
