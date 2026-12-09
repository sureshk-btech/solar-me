import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface WarpStreaksProps {
  flightIntensityRef: React.MutableRefObject<number>;
  isMobile: boolean;
  reducedMotion: boolean;
}

interface StreakSeed {
  angle: number;
  ringRadius: number;
  depthPhase: number;
  speed: number;
  lengthFactor: number;
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Subtle peripheral star-stretch dust streaks that appear only during
 * inter-planet camera flights and fade out cleanly upon arrival.
 */
export function WarpStreaks({
  flightIntensityRef,
  isMobile,
  reducedMotion,
}: WarpStreaksProps) {
  const count = isMobile ? 48 : 110;
  const phaseRef = useRef(0);

  const camForward = useMemo(() => new THREE.Vector3(), []);
  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);
  const pHead = useMemo(() => new THREE.Vector3(), []);
  const pTail = useMemo(() => new THREE.Vector3(), []);

  const { lineSegments, geometry, material, seeds } = useMemo(() => {
    const rand = createSeededRandom(77319);
    const seedList: StreakSeed[] = [];

    for (let i = 0; i < count; i++) {
      seedList.push({
        angle: rand() * Math.PI * 2,
        // Keep central sightline completely unobstructed; frame streaks around periphery
        ringRadius: 4.8 + rand() * 9.5,
        depthPhase: rand(),
        speed: 0.75 + rand() * 0.85,
        lengthFactor: 0.85 + rand() * 1.15,
      });
    }

    const positions = new Float32Array(count * 2 * 3);
    const colors = new Float32Array(count * 2 * 3);
    const bright = new THREE.Color('#D6EBFF');
    const dim = new THREE.Color('#3A6EA5');

    for (let i = 0; i < count; i++) {
      // Head vertex brighter, tail vertex softer
      colors[i * 6] = bright.r;
      colors[i * 6 + 1] = bright.g;
      colors[i * 6 + 2] = bright.b;
      colors[i * 6 + 3] = dim.r * 0.18;
      colors[i * 6 + 4] = dim.g * 0.18;
      colors[i * 6 + 5] = dim.b * 0.18;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const lines = new THREE.LineSegments(geo, mat);
    lines.visible = false;

    return {
      lineSegments: lines,
      geometry: geo,
      material: mat,
      seeds: seedList,
    };
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }, delta) => {
    const intensity = reducedMotion ? 0 : flightIntensityRef.current;

    if (intensity < 0.025) {
      lineSegments.visible = false;
      material.opacity = 0;
      return;
    }

    lineSegments.visible = true;
    material.opacity = Math.min(0.46, intensity * 0.52);

    const dt = Math.min(delta, 0.05);
    phaseRef.current += dt * (1.2 + intensity * 2.4);

    camera.getWorldDirection(camForward);
    camRight.crossVectors(camForward, camera.up).normalize();
    camUp.crossVectors(camRight, camForward).normalize();

    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const baseStreakLen = (0.7 + intensity * 2.9);

    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const zCycle = (s.depthPhase - phaseRef.current * s.speed) % 1;
      const depthFrac = zCycle < 0 ? zCycle + 1 : zCycle;
      const forwardDist = 4.5 + depthFrac * 24;

      const rx = Math.cos(s.angle) * s.ringRadius;
      const ry = Math.sin(s.angle) * s.ringRadius * 0.68;

      pHead
        .copy(camera.position)
        .addScaledVector(camForward, forwardDist)
        .addScaledVector(camRight, rx)
        .addScaledVector(camUp, ry);

      pTail
        .copy(pHead)
        .addScaledVector(camForward, baseStreakLen * s.lengthFactor);

      posAttr.setXYZ(i * 2, pHead.x, pHead.y, pHead.z);
      posAttr.setXYZ(i * 2 + 1, pTail.x, pTail.y, pTail.z);
    }

    posAttr.needsUpdate = true;
  });

  return <primitive object={lineSegments} frustumCulled={false} />;
}
