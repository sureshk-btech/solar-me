import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelestialBodyConfig } from '../../types/orbit';
import { createProceduralPlanetTextures } from '../../utils/proceduralTextures';
import { EarthSatellite } from './EarthSatellite';
import { PlanetMoons } from './PlanetMoons';
import {
  ATMOSPHERE_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  EARTH_NIGHT_FRAGMENT_SHADER,
  EARTH_NIGHT_VERTEX_SHADER,
} from './shaders';

interface PlanetProps {
  config: CelestialBodyConfig;
  isSelected: boolean;
  isHovered: boolean;
  hasActiveSelection: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  registerPosition: (id: string, pos: THREE.Vector3) => void;
}

function createRadialRingGeometry(
  innerRadius: number,
  outerRadius: number,
  thetaSegments: number,
): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, thetaSegments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v3 = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const radius = v3.length();
    const u = (radius - innerRadius) / (outerRadius - innerRadius);
    uv.setXY(i, Math.max(0, Math.min(1, u)), 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

export function Planet({
  config,
  isSelected,
  isHovered,
  hasActiveSelection,
  reducedMotion,
  isMobile,
  onSelect,
  onHover,
  registerPosition,
}: PlanetProps) {
  const orbitGroupRef = useRef<THREE.Group>(null);
  const planetMeshRef = useRef<THREE.Mesh>(null);
  const nightMeshRef = useRef<THREE.Mesh>(null);
  const cloudMeshRef = useRef<THREE.Mesh>(null);
  // Gentle per-visit orbital phase offset so planets organically align with the distant black hole differently each visit
  const angleRef = useRef(
    config.initialAngle +
      (Math.random() - 0.5) * (config.id === 'pluto' ? 0.42 : 1.45),
  );
  const positionRef = useRef(new THREE.Vector3());

  const segments = isMobile ? 32 : 52;

  const textures = useMemo(
    () => createProceduralPlanetTextures(config.surface, !isMobile),
    [config.surface, isMobile],
  );

  const {
    sphereGeo,
    nightGeo,
    cloudGeo,
    atmosphereGeo,
    ringGeo,
    reticleGeo,
    surfaceMaterial,
    nightMaterial,
    cloudMaterial,
    atmosphereMaterial,
    ringMaterial,
    reticleMaterial,
  } = useMemo(() => {
    const sGeo = new THREE.SphereGeometry(config.size, segments, segments);
    const nGeo = textures.nightMap
      ? new THREE.SphereGeometry(config.size * 1.01, segments, segments)
      : null;
    const cGeo = config.surface.hasClouds
      ? new THREE.SphereGeometry(config.size * 1.022, segments, segments)
      : null;
    const aGeo = new THREE.SphereGeometry(config.size * 1.065, Math.max(24, segments - 12), Math.max(24, segments - 12));

    const rGeo = config.surface.hasRings
      ? createRadialRingGeometry(
          config.size * (config.surface.ringInnerScale ?? 1.4),
          config.size * (config.surface.ringOuterScale ?? 2.45),
          isMobile ? 64 : 112,
        )
      : null;

    const retGeo = new THREE.RingGeometry(
      config.size * (config.surface.hasRings ? 2.75 : 1.38),
      config.size * (config.surface.hasRings ? 2.83 : 1.45),
      64,
    );

    const surfMat = new THREE.MeshStandardMaterial({
      map: textures.map,
      bumpMap: textures.bumpMap,
      bumpScale: config.surface.type === 'mercury' || config.surface.type === 'mars' ? 0.045 : 0.015,
      roughness: config.surface.roughness,
      metalness: config.surface.metalness,
    });

    const nMat = textures.nightMap
      ? new THREE.ShaderMaterial({
          vertexShader: EARTH_NIGHT_VERTEX_SHADER,
          fragmentShader: EARTH_NIGHT_FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uNightMap: { value: textures.nightMap },
            uSunPosition: { value: new THREE.Vector3(0, 0, 0) },
          },
        })
      : null;

    const cMat = textures.cloudMap
      ? new THREE.MeshStandardMaterial({
          map: textures.cloudMap,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          roughness: 0.9,
          metalness: 0,
        })
      : null;

    const aMat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(config.surface.atmosphereColor) },
        uIntensity: { value: config.surface.atmosphereIntensity },
        uSunPosition: { value: new THREE.Vector3(0, 0, 0) },
      },
    });

    const rMat = textures.ringMap
      ? new THREE.MeshStandardMaterial({
          map: textures.ringMap,
          emissiveMap: textures.ringMap,
          emissive: new THREE.Color('#EED6A8'),
          emissiveIntensity: 0.38,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          roughness: 0.72,
          metalness: 0.08,
          depthWrite: false,
        })
      : null;

    const retMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(config.accentColor),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    return {
      sphereGeo: sGeo,
      nightGeo: nGeo,
      cloudGeo: cGeo,
      atmosphereGeo: aGeo,
      ringGeo: rGeo,
      reticleGeo: retGeo,
      surfaceMaterial: surfMat,
      nightMaterial: nMat,
      cloudMaterial: cMat,
      atmosphereMaterial: aMat,
      ringMaterial: rMat,
      reticleMaterial: retMat,
    };
  }, [config.size, config.surface, config.accentColor, isMobile, segments, textures]);

  // Compute initial position synchronously so camera always has valid coordinates
  useEffect(() => {
    const theta = angleRef.current;
    positionRef.current.set(
      Math.cos(theta) * config.orbitRadius,
      Math.sin(theta) * config.orbitRadius * Math.sin(config.orbitInclination),
      Math.sin(theta) * config.orbitRadius,
    );
    if (orbitGroupRef.current) {
      orbitGroupRef.current.position.copy(positionRef.current);
    }
    registerPosition(config.id, positionRef.current);
  }, [config.id, config.orbitInclination, config.orbitRadius, registerPosition]);

  useEffect(() => {
    return () => {
      textures.dispose();
      sphereGeo.dispose();
      nightGeo?.dispose();
      cloudGeo?.dispose();
      atmosphereGeo.dispose();
      ringGeo?.dispose();
      reticleGeo.dispose();
      surfaceMaterial.dispose();
      nightMaterial?.dispose();
      cloudMaterial?.dispose();
      atmosphereMaterial.dispose();
      ringMaterial?.dispose();
      reticleMaterial.dispose();
    };
  }, [
    textures,
    sphereGeo,
    nightGeo,
    cloudGeo,
    atmosphereGeo,
    ringGeo,
    reticleGeo,
    surfaceMaterial,
    nightMaterial,
    cloudMaterial,
    atmosphereMaterial,
    ringMaterial,
    reticleMaterial,
  ]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);

    if (!reducedMotion) {
      // Gently slow orbital speed when focused or hovered so interaction feels deliberate
      const speedMultiplier = isSelected ? 0.14 : isHovered ? 0.25 : hasActiveSelection ? 0.45 : 1;
      angleRef.current += clampedDelta * config.orbitSpeed * speedMultiplier;
    }

    const theta = angleRef.current;
    const x = Math.cos(theta) * config.orbitRadius;
    const z = Math.sin(theta) * config.orbitRadius;
    const y = Math.sin(theta) * config.orbitRadius * Math.sin(config.orbitInclination);

    positionRef.current.set(x, y, z);
    registerPosition(config.id, positionRef.current);

    if (orbitGroupRef.current) {
      orbitGroupRef.current.position.copy(positionRef.current);

      const targetScale = isHovered && !isSelected ? config.animation.hoverScale : 1;
      const nextScale =
        orbitGroupRef.current.scale.x +
        (targetScale - orbitGroupRef.current.scale.x) * Math.min(1, clampedDelta * 7);
      orbitGroupRef.current.scale.setScalar(nextScale);
    }

    if (planetMeshRef.current && !reducedMotion) {
      planetMeshRef.current.rotation.y += clampedDelta * config.rotationSpeed;
    }

    if (nightMeshRef.current && planetMeshRef.current) {
      nightMeshRef.current.rotation.y = planetMeshRef.current.rotation.y;
    }

    if (cloudMeshRef.current && !reducedMotion) {
      cloudMeshRef.current.rotation.y += clampedDelta * (config.rotationSpeed * 1.28);
    }

    const targetReticleOpacity = isHovered && !isSelected ? 0.55 : 0;
    reticleMaterial.opacity +=
      (targetReticleOpacity - reticleMaterial.opacity) * Math.min(1, clampedDelta * 8);

    atmosphereMaterial.uniforms.uIntensity.value =
      config.surface.atmosphereIntensity * (isHovered ? 1.25 : 1);
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover(config.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover(null);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(config.id);
  };

  return (
    <group ref={orbitGroupRef} name={`celestial-${config.id}`}>
      {/* Invisible slightly larger hit sphere for effortless clicking on smaller planets */}
      <mesh
        visible={false}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <sphereGeometry args={[Math.max(config.size * 1.38, 1.05), 16, 16]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      <group rotation={[0, 0, config.axialTilt]}>
        <mesh
          ref={planetMeshRef}
          geometry={sphereGeo}
          material={surfaceMaterial}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
        />

        {nightGeo && nightMaterial && (
          <mesh ref={nightMeshRef} geometry={nightGeo} material={nightMaterial} />
        )}

        {cloudGeo && cloudMaterial && (
          <mesh ref={cloudMeshRef} geometry={cloudGeo} material={cloudMaterial} />
        )}

        <mesh geometry={atmosphereGeo} material={atmosphereMaterial} />

        {ringGeo && ringMaterial && (
          <mesh
            geometry={ringGeo}
            material={ringMaterial}
            rotation={[Math.PI / 2, 0, 0]}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
            onClick={handleClick}
          />
        )}
      </group>

      {config.surface.hasSatellite && (
        <EarthSatellite planetRadius={config.size} reducedMotion={reducedMotion} />
      )}

      {config.surface.moons && config.surface.moons.length > 0 && (
        <PlanetMoons
          moons={config.surface.moons}
          planetRadius={config.size}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Subtle orbital selection reticle on hover */}
      <mesh
        geometry={reticleGeo}
        material={reticleMaterial}
        rotation={[-Math.PI / 2, 0, 0]}
      />

      {isHovered && !hasActiveSelection && !isMobile && (
        <Html
          position={[0, config.size + (config.surface.hasRings ? 1.1 : 0.72), 0]}
          center
          distanceFactor={24}
          style={{ pointerEvents: 'none' }}
        >
          <div className="planet-hover-card" style={{ borderColor: `${config.accentColor}55` }}>
            <span className="planet-hover-card__name" style={{ color: config.accentColor }}>
              {config.name}
            </span>
            <span className="planet-hover-card__desc">{config.shortDescription}</span>
          </div>
        </Html>
      )}
    </group>
  );
}
