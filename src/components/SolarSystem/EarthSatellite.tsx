import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface EarthSatelliteProps {
  planetRadius: number;
  reducedMotion: boolean;
}

export function EarthSatellite({ planetRadius, reducedMotion }: EarthSatelliteProps) {
  const craftRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const angleRef = useRef(0.6);

  const orbitRadius = planetRadius * 1.74;

  const {
    orbitLine,
    orbitGeo,
    orbitMat,
    busGeo,
    panelGeo,
    strutGeo,
    dishGeo,
    beaconGeo,
    goldMat,
    solarMat,
    metalMat,
    beaconMat,
  } = useMemo(() => {
    const segments = 96;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * orbitRadius, 0, Math.sin(a) * orbitRadius));
    }
    const oGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const oMat = new THREE.LineBasicMaterial({
      color: '#72BFFF',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const oLine = new THREE.LineLoop(oGeo, oMat);

    const bGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.11, 8);
    const pGeo = new THREE.BoxGeometry(0.24, 0.008, 0.075);
    const sGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.54, 6);
    const dGeo = new THREE.ConeGeometry(0.032, 0.022, 12, 1, true);
    const bcGeo = new THREE.SphereGeometry(0.014, 10, 10);

    const gMat = new THREE.MeshStandardMaterial({
      color: '#E0B96B',
      roughness: 0.34,
      metalness: 0.78,
    });
    const sMat = new THREE.MeshStandardMaterial({
      color: '#2158AD',
      emissive: '#0B234A',
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.65,
    });
    const mMat = new THREE.MeshStandardMaterial({
      color: '#D4DFEE',
      roughness: 0.35,
      metalness: 0.8,
    });
    const bcMat = new THREE.MeshBasicMaterial({
      color: '#72BFFF',
      transparent: true,
      opacity: 0.95,
    });

    return {
      orbitLine: oLine,
      orbitGeo: oGeo,
      orbitMat: oMat,
      busGeo: bGeo,
      panelGeo: pGeo,
      strutGeo: sGeo,
      dishGeo: dGeo,
      beaconGeo: bcGeo,
      goldMat: gMat,
      solarMat: sMat,
      metalMat: mMat,
      beaconMat: bcMat,
    };
  }, [orbitRadius]);

  useEffect(() => {
    beaconMatRef.current = beaconMat;
    return () => {
      orbitGeo.dispose();
      orbitMat.dispose();
      busGeo.dispose();
      panelGeo.dispose();
      strutGeo.dispose();
      dishGeo.dispose();
      beaconGeo.dispose();
      goldMat.dispose();
      solarMat.dispose();
      metalMat.dispose();
      beaconMat.dispose();
    };
  }, [
    orbitGeo,
    orbitMat,
    busGeo,
    panelGeo,
    strutGeo,
    dishGeo,
    beaconGeo,
    goldMat,
    solarMat,
    metalMat,
    beaconMat,
  ]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!reducedMotion) {
      angleRef.current += dt * 0.68;
    }

    const a = angleRef.current;
    if (craftRef.current) {
      craftRef.current.position.set(
        Math.cos(a) * orbitRadius,
        0,
        Math.sin(a) * orbitRadius,
      );
      // Keep satellite oriented tangentially along its orbit with solar wings angled to space
      craftRef.current.rotation.set(0.22, -a, 0.15);
    }

    if (beaconMatRef.current) {
      const pulse = reducedMotion ? 0.9 : 0.45 + 0.55 * Math.sin(clock.getElapsedTime() * 4.5);
      beaconMatRef.current.opacity = pulse;
    }
  });

  return (
    <group rotation={[0.46, 0.3, -0.24]} name="earth-satellite-orbit">
      <primitive object={orbitLine} />

      <group ref={craftRef} scale={1.72}>
        {/* Gold thermal-foil main satellite bus */}
        <mesh geometry={busGeo} material={goldMat} rotation={[Math.PI / 2, 0, 0]} />

        {/* Crossbar strut holding twin solar arrays */}
        <mesh geometry={strutGeo} material={metalMat} rotation={[0, 0, Math.PI / 2]} />

        {/* Port & starboard sapphire solar wings */}
        <mesh geometry={panelGeo} material={solarMat} position={[-0.17, 0, 0]} />
        <mesh geometry={panelGeo} material={solarMat} position={[0.17, 0, 0]} />

        {/* Parabolic comms dish facing inward toward Earth */}
        <mesh
          geometry={dishGeo}
          material={metalMat}
          position={[0, -0.052, 0]}
          rotation={[Math.PI, 0, 0]}
        />

        {/* Soft pulsing cyan telemetry beacon */}
        <mesh geometry={beaconGeo} material={beaconMat} position={[0, 0.068, 0]} />
      </group>
    </group>
  );
}
