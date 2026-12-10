import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ACCRETION_DISK_FRAGMENT_SHADER,
  ACCRETION_DISK_VERTEX_SHADER,
  BLACKHOLE_HALO_FRAGMENT_SHADER,
  BLACKHOLE_HALO_VERTEX_SHADER,
} from './shaders';

interface BlackHoleProps {
  reducedMotion: boolean;
}

function createRadialDiskGeometry(
  innerRadius: number,
  outerRadius: number,
  segments: number,
): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = v.length();
    const u = (r - innerRadius) / (outerRadius - innerRadius);
    uv.setXY(i, Math.max(0, Math.min(1, u)), 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

// Permanently anchored in deep space in the upper-right sky (aspect-matched so portrait phones/tablets frame it cleanly)
const DESKTOP_BLACK_HOLE_POSITION: [number, number, number] = [76, -21, -168];
const PORTRAIT_TABLET_POSITION: [number, number, number] = [34, -22, -166];
const PORTRAIT_MOBILE_POSITION: [number, number, number] = [16, -23, -165];
const BLACK_HOLE_ROTATION: [number, number, number] = [0.22, -0.34, 0.18];
const DESKTOP_BLACK_HOLE_SCALE = 0.94;
const PORTRAIT_TABLET_SCALE = 1.02;
const PORTRAIT_MOBILE_SCALE = 1.12;

/**
 * Permanently stationary Gargantua-inspired relativistic black hole in deep space.
 * Its equatorial accretion disk keeps a fixed 3D orientation in world space so different
 * planets and camera orbits naturally reveal it from genuinely different 3D angles,
 * while its gravitational lensing halo always faces the observer.
 */
export function BlackHole({ reducedMotion }: BlackHoleProps) {
  const haloMeshRef = useRef<THREE.Mesh>(null);
  const { size } = useThree();

  const aspect = size.width / Math.max(1, size.height);
  const isPortraitMobile = aspect < 0.72;
  const isPortraitTablet = !isPortraitMobile && aspect < 1.0;

  const position = isPortraitMobile
    ? PORTRAIT_MOBILE_POSITION
    : isPortraitTablet
      ? PORTRAIT_TABLET_POSITION
      : DESKTOP_BLACK_HOLE_POSITION;

  const scale = isPortraitMobile
    ? PORTRAIT_MOBILE_SCALE
    : isPortraitTablet
      ? PORTRAIT_TABLET_SCALE
      : DESKTOP_BLACK_HOLE_SCALE;

  const {
    coreGeo,
    diskGeo,
    lensedArcGeo,
    haloGeo,
    coreMat,
    diskMat,
    haloMat,
  } = useMemo(() => {
    const horizonRadius = 5.9;

    const cGeo = new THREE.SphereGeometry(horizonRadius, 40, 40);
    const dGeo = createRadialDiskGeometry(horizonRadius * 1.28, horizonRadius * 4.5, 112);
    const lGeo = createRadialDiskGeometry(horizonRadius * 1.14, horizonRadius * 2.25, 96);
    const hGeo = new THREE.PlaneGeometry(horizonRadius * 6.4, horizonRadius * 6.4);

    const cMat = new THREE.MeshBasicMaterial({
      color: '#000000',
    });

    const dMat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_DISK_VERTEX_SHADER,
      fragmentShader: ACCRETION_DISK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
      },
    });

    const hMat = new THREE.ShaderMaterial({
      vertexShader: BLACKHOLE_HALO_VERTEX_SHADER,
      fragmentShader: BLACKHOLE_HALO_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
      },
    });

    return {
      coreGeo: cGeo,
      diskGeo: dGeo,
      lensedArcGeo: lGeo,
      haloGeo: hGeo,
      coreMat: cMat,
      diskMat: dMat,
      haloMat: hMat,
    };
  }, [reducedMotion]);

  useEffect(() => {
    return () => {
      coreGeo.dispose();
      diskGeo.dispose();
      lensedArcGeo.dispose();
      haloGeo.dispose();
      coreMat.dispose();
      diskMat.dispose();
      haloMat.dispose();
    };
  }, [coreGeo, diskGeo, lensedArcGeo, haloGeo, coreMat, diskMat, haloMat]);

  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime();
    diskMat.uniforms.uTime.value = t;
    haloMat.uniforms.uTime.value = t;

    // Relativistic gravitational lensing halo always faces the observer
    if (haloMeshRef.current) {
      haloMeshRef.current.lookAt(camera.position);
    }
  });

  return (
    <group
      position={position}
      scale={scale}
      name="distant-black-hole"
    >
      {/* Fixed 3D tilted accretion structure — viewing angle changes naturally as you explore */}
      <group rotation={BLACK_HOLE_ROTATION}>
        {/* Pitch-black event horizon */}
        <mesh geometry={coreGeo} material={coreMat} />

        {/* Swirling equatorial accretion disk */}
        <mesh geometry={diskGeo} material={diskMat} rotation={[Math.PI / 2 - 0.14, 0, 0]} />

        {/* Secondary warped perpendicular light ring for 3D relativistic depth */}
        <mesh geometry={lensedArcGeo} material={diskMat} rotation={[0.14, 0.25, 0]} />
      </group>

      {/* Observer-facing Einstein photon ring + gravitationally lensed golden arches */}
      <mesh ref={haloMeshRef} geometry={haloGeo} material={haloMat} />
    </group>
  );
}
