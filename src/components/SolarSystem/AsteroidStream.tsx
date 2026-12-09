import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface AsteroidStreamProps {
  mode: 'rocky' | 'icy' | null;
  isMobile: boolean;
  reducedMotion: boolean;
}

interface StreamRock {
  xOffset: number;
  yOffset: number;
  zPhase: number;
  speed: number;
  scale: [number, number, number];
  rot: [number, number, number];
  spin: [number, number, number];
  paletteIndex: number;
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createCraggyGeometry(): THREE.IcosahedronGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 6.1 + v.y * 4.2) * 0.17 +
      Math.cos(v.z * 5.4 - v.x * 3.1) * 0.14;
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const NEAR_Z = 1.6;
const FAR_Z = 27.5;
const SPAN_Z = FAR_Z - NEAR_Z;

/**
 * Sparse tumbling asteroids / Kuiper ice fragments drifting slowly from deep space
 * toward the viewer along the viewport periphery on Mars, Jupiter, and Pluto.
 */
export function AsteroidStream({ mode, isMobile, reducedMotion }: AsteroidStreamProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const visibilityRef = useRef(0);
  const activeStyleRef = useRef<'rocky' | 'icy'>('rocky');

  const count = isMobile ? 14 : 26;

  const camForward = useMemo(() => new THREE.Vector3(), []);
  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const worldPos = useMemo(() => new THREE.Vector3(), []);

  const rockyPalette = useMemo(
    () => [
      new THREE.Color('#8E7B6E'),
      new THREE.Color('#6D6560'),
      new THREE.Color('#A8876F'),
      new THREE.Color('#57524F'),
      new THREE.Color('#B59A84'),
    ],
    [],
  );

  const icyPalette = useMemo(
    () => [
      new THREE.Color('#B8CBE2'),
      new THREE.Color('#D5E3F5'),
      new THREE.Color('#95A8C4'),
      new THREE.Color('#C8C0DE'),
      new THREE.Color('#E3EDF9'),
    ],
    [],
  );

  const { geometry, material, rocks } = useMemo(() => {
    const rand = createSeededRandom(314159);
    const geo = createCraggyGeometry();
    const mat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.9,
      metalness: 0.08,
      flatShading: true,
      transparent: true,
      opacity: 0,
    });

    const list: StreamRock[] = [];
    for (let i = 0; i < count; i++) {
      // Place rocks in a peripheral corridor around the left, top, bottom & far edges
      // so they frame the planet cleanly without obscuring the center planet or right story panel
      const lane = rand();
      let xOffset: number;
      let yOffset: number;

      if (lane < 0.48) {
        // Left flank sweeping past the planet's outer side
        xOffset = -(3.4 + rand() * 5.2);
        yOffset = (rand() - 0.5) * 6.4;
      } else if (lane < 0.78) {
        // Upper / lower foreground & midground sweep
        xOffset = -4.2 + rand() * 6.4;
        const sign = rand() < 0.5 ? 1 : -1;
        yOffset = sign * (2.6 + rand() * 3.2);
      } else {
        // Far outer periphery for balanced 3D parallax
        xOffset = 2.6 + rand() * 4.4;
        yOffset = (rand() < 0.5 ? 1 : -1) * (2.8 + rand() * 2.8);
      }

      const base = rand() > 0.85 ? 0.14 + rand() * 0.08 : 0.055 + rand() * 0.075;
      list.push({
        xOffset,
        yOffset,
        zPhase: rand(),
        speed: 0.075 + rand() * 0.065,
        scale: [
          base * (0.75 + rand() * 0.6),
          base * (0.65 + rand() * 0.55),
          base * (0.75 + rand() * 0.6),
        ],
        rot: [rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2],
        spin: [
          (rand() - 0.5) * 0.9,
          (rand() - 0.5) * 0.9,
          (rand() - 0.5) * 0.9,
        ],
        paletteIndex: Math.floor(rand() * 5),
      });
    }

    return { geometry: geo, material: mat, rocks: list };
  }, [count]);

  // Apply palette colors when switching between rocky (Mars/Jupiter) and icy (Pluto)
  useEffect(() => {
    if (mode) {
      activeStyleRef.current = mode;
    }
    const mesh = meshRef.current;
    if (!mesh) return;

    const palette = activeStyleRef.current === 'icy' ? icyPalette : rockyPalette;
    for (let i = 0; i < rocks.length; i++) {
      mesh.setColorAt(i, palette[rocks[i].paletteIndex % palette.length]);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [icyPalette, mode, rockyPalette, rocks]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera, clock }, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dt = Math.min(delta, 0.05);
    const targetVis = mode && !reducedMotion ? 1 : 0;
    const rate = targetVis > visibilityRef.current ? dt * 1.4 : dt * 2.8;
    visibilityRef.current += (targetVis - visibilityRef.current) * Math.min(1, rate);

    if (visibilityRef.current < 0.01) {
      mesh.visible = false;
      material.opacity = 0;
      return;
    }

    mesh.visible = true;
    material.opacity = visibilityRef.current * (activeStyleRef.current === 'icy' ? 0.88 : 0.92);

    const t = clock.getElapsedTime();
    camera.getWorldDirection(camForward);
    camRight.crossVectors(camForward, camera.up).normalize();
    camUp.crossVectors(camRight, camForward).normalize();

    const spreadScale = isMobile ? 0.55 : 1;

    for (let i = 0; i < rocks.length; i++) {
      const r = rocks[i];
      // Continuous drift from FAR_Z -> NEAR_Z (toward the viewer/screen)
      r.zPhase = (r.zPhase + dt * r.speed) % 1;
      const depth = FAR_Z - r.zPhase * SPAN_Z;

      // Gently fan outward as rocks approach the camera for natural perspective parallax
      const perspectiveSpread = 0.65 + (1 - r.zPhase) * 0.55;
      const rx = r.xOffset * spreadScale * perspectiveSpread;
      const ry = r.yOffset * spreadScale * perspectiveSpread;

      worldPos
        .copy(camera.position)
        .addScaledVector(camForward, depth)
        .addScaledVector(camRight, rx)
        .addScaledVector(camUp, ry);

      // Smooth fade-in at far spawn and smooth shrink before passing the camera near plane
      const farFade = Math.min(1, r.zPhase / 0.14);
      const nearFade = Math.min(1, (1 - r.zPhase) / 0.12);
      const envelope = farFade * nearFade * visibilityRef.current;

      dummy.position.copy(worldPos);
      dummy.rotation.set(
        r.rot[0] + t * r.spin[0],
        r.rot[1] + t * r.spin[1],
        r.rot[2] + t * r.spin[2],
      );
      dummy.scale.set(
        r.scale[0] * envelope,
        r.scale[1] * envelope,
        r.scale[2] * envelope,
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
      name="toward-camera-asteroid-stream"
    />
  );
}
