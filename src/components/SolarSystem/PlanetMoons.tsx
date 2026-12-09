import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { MoonConfig } from '../../types/orbit';

interface PlanetMoonsProps {
  moons: MoonConfig[];
  planetRadius: number;
  reducedMotion: boolean;
}

interface SingleMoonProps {
  moon: MoonConfig;
  planetRadius: number;
  reducedMotion: boolean;
}

function SingleMoon({ moon, planetRadius, reducedMotion }: SingleMoonProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const angleRef = useRef(moon.initialAngle);
  const orbitRadius = planetRadius * moon.distanceMultiplier;

  const { sphereGeo, sphereMat, orbitLine, orbitGeo, orbitMat } = useMemo(() => {
    const sGeo = new THREE.SphereGeometry(moon.size, 20, 20);
    const sMat = new THREE.MeshStandardMaterial({
      color: moon.color,
      roughness: 0.88,
      metalness: 0.04,
    });

    const segments = 72;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(
        new THREE.Vector3(
          Math.cos(a) * orbitRadius,
          Math.sin(a) * orbitRadius * Math.sin(moon.inclination),
          Math.sin(a) * orbitRadius,
        ),
      );
    }
    const oGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const oMat = new THREE.LineBasicMaterial({
      color: '#9AA8BC',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const oLine = new THREE.LineLoop(oGeo, oMat);

    return {
      sphereGeo: sGeo,
      sphereMat: sMat,
      orbitLine: oLine,
      orbitGeo: oGeo,
      orbitMat: oMat,
    };
  }, [moon.color, moon.inclination, moon.size, orbitRadius]);

  useEffect(() => {
    return () => {
      sphereGeo.dispose();
      sphereMat.dispose();
      orbitGeo.dispose();
      orbitMat.dispose();
    };
  }, [sphereGeo, sphereMat, orbitGeo, orbitMat]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!reducedMotion) {
      angleRef.current += dt * moon.orbitSpeed;
    }

    const a = angleRef.current;
    if (meshRef.current) {
      meshRef.current.position.set(
        Math.cos(a) * orbitRadius,
        Math.sin(a) * orbitRadius * Math.sin(moon.inclination),
        Math.sin(a) * orbitRadius,
      );
      if (!reducedMotion) {
        meshRef.current.rotation.y += dt * 0.25;
      }
    }
  });

  return (
    <group name={`moon-${moon.id}`}>
      <primitive object={orbitLine} />
      <mesh ref={meshRef} geometry={sphereGeo} material={sphereMat} />
    </group>
  );
}

export function PlanetMoons({ moons, planetRadius, reducedMotion }: PlanetMoonsProps) {
  return (
    <group name="planet-moons">
      {moons.map((moon) => (
        <SingleMoon
          key={moon.id}
          moon={moon}
          planetRadius={planetRadius}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}
