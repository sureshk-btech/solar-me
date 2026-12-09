import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface AsteroidBeltProps {
  isMobile: boolean;
  reducedMotion: boolean;
}

interface AsteroidOrbitData {
  radius: number;
  angle: number;
  speed: number;
  yOffset: number;
  inclination: number;
  scale: [number, number, number];
  rot: [number, number, number];
  spin: [number, number, number];
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createRockyGeometry(): THREE.IcosahedronGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 5.3 + v.y * 3.7) * 0.14 +
      Math.cos(v.z * 4.9 - v.x * 2.8) * 0.12;
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function AsteroidBelt({ isMobile, reducedMotion }: AsteroidBeltProps) {
  const mainMeshRef = useRef<THREE.InstancedMesh>(null);
  const kuiperMeshRef = useRef<THREE.InstancedMesh>(null);

  const mainCount = isMobile ? 220 : 520;
  const kuiperCount = isMobile ? 90 : 210;

  const { geometry, mainMaterial, kuiperMaterial, mainData, kuiperData } = useMemo(() => {
    const rand = createSeededRandom(90421);
    const rockGeo = createRockyGeometry();

    const mainMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });

    const kuiperMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.86,
      metalness: 0.12,
      flatShading: true,
    });

    // Main Asteroid Belt between Mars (14.3) and Jupiter (19.2)
    const main: AsteroidOrbitData[] = [];
    for (let i = 0; i < mainCount; i++) {
      const r = 15.85 + (rand() + rand()) * 0.92; // concentrated around 16.2-17.4
      const baseSize = rand() > 0.92 ? 0.095 + rand() * 0.075 : 0.032 + rand() * 0.055;
      main.push({
        radius: r,
        angle: rand() * Math.PI * 2,
        speed: 0.036 + rand() * 0.018,
        yOffset: (rand() - 0.5) * 0.9,
        inclination: (rand() - 0.5) * 0.06,
        scale: [
          baseSize * (0.75 + rand() * 0.65),
          baseSize * (0.65 + rand() * 0.55),
          baseSize * (0.75 + rand() * 0.65),
        ],
        rot: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
        spin: [
          (rand() - 0.5) * 0.7,
          (rand() - 0.5) * 0.7,
          (rand() - 0.5) * 0.7,
        ],
      });
    }

    // Outer Kuiper Belt icy fragments drifting beyond Neptune around Pluto's region
    const kuiper: AsteroidOrbitData[] = [];
    for (let i = 0; i < kuiperCount; i++) {
      const r = 31.8 + rand() * 6.8;
      const baseSize = rand() > 0.9 ? 0.11 + rand() * 0.07 : 0.042 + rand() * 0.06;
      kuiper.push({
        radius: r,
        angle: rand() * Math.PI * 2,
        speed: 0.008 + rand() * 0.008,
        yOffset: (rand() - 0.5) * 2.8,
        inclination: (rand() - 0.5) * 0.14,
        scale: [
          baseSize * (0.7 + rand() * 0.7),
          baseSize * (0.65 + rand() * 0.55),
          baseSize * (0.7 + rand() * 0.7),
        ],
        rot: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
        spin: [
          (rand() - 0.5) * 0.45,
          (rand() - 0.5) * 0.45,
          (rand() - 0.5) * 0.45,
        ],
      });
    }

    return {
      geometry: rockGeo,
      mainMaterial: mainMat,
      kuiperMaterial: kuiperMat,
      mainData: main,
      kuiperData: kuiper,
    };
  }, [mainCount, kuiperCount]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Initialize instance transforms & per-instance rocky/icy colors
  useEffect(() => {
    const rand = createSeededRandom(55109);
    const mainPalette = [
      new THREE.Color('#8E8479'),
      new THREE.Color('#6F6760'),
      new THREE.Color('#A6927E'),
      new THREE.Color('#5A5552'),
      new THREE.Color('#B8A592'),
    ];
    const kuiperPalette = [
      new THREE.Color('#8B9AB2'),
      new THREE.Color('#A6B5CB'),
      new THREE.Color('#73829C'),
      new THREE.Color('#B9B1C4'),
    ];

    if (mainMeshRef.current) {
      for (let i = 0; i < mainData.length; i++) {
        const a = mainData[i];
        dummy.position.set(
          Math.cos(a.angle) * a.radius,
          a.yOffset + Math.sin(a.angle) * a.radius * Math.sin(a.inclination),
          Math.sin(a.angle) * a.radius,
        );
        dummy.rotation.set(a.rot[0], a.rot[1], a.rot[2]);
        dummy.scale.set(a.scale[0], a.scale[1], a.scale[2]);
        dummy.updateMatrix();
        mainMeshRef.current.setMatrixAt(i, dummy.matrix);
        mainMeshRef.current.setColorAt(
          i,
          mainPalette[Math.floor(rand() * mainPalette.length)],
        );
      }
      mainMeshRef.current.instanceMatrix.needsUpdate = true;
      if (mainMeshRef.current.instanceColor) {
        mainMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (kuiperMeshRef.current) {
      for (let i = 0; i < kuiperData.length; i++) {
        const a = kuiperData[i];
        dummy.position.set(
          Math.cos(a.angle) * a.radius,
          a.yOffset + Math.sin(a.angle) * a.radius * Math.sin(a.inclination),
          Math.sin(a.angle) * a.radius,
        );
        dummy.rotation.set(a.rot[0], a.rot[1], a.rot[2]);
        dummy.scale.set(a.scale[0], a.scale[1], a.scale[2]);
        dummy.updateMatrix();
        kuiperMeshRef.current.setMatrixAt(i, dummy.matrix);
        kuiperMeshRef.current.setColorAt(
          i,
          kuiperPalette[Math.floor(rand() * kuiperPalette.length)],
        );
      }
      kuiperMeshRef.current.instanceMatrix.needsUpdate = true;
      if (kuiperMeshRef.current.instanceColor) {
        kuiperMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [dummy, mainData, kuiperData]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      mainMaterial.dispose();
      kuiperMaterial.dispose();
    };
  }, [geometry, mainMaterial, kuiperMaterial]);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();

    if (mainMeshRef.current) {
      for (let i = 0; i < mainData.length; i++) {
        const a = mainData[i];
        const theta = a.angle + t * a.speed;
        dummy.position.set(
          Math.cos(theta) * a.radius,
          a.yOffset + Math.sin(theta) * a.radius * Math.sin(a.inclination),
          Math.sin(theta) * a.radius,
        );
        dummy.rotation.set(
          a.rot[0] + t * a.spin[0],
          a.rot[1] + t * a.spin[1],
          a.rot[2] + t * a.spin[2],
        );
        dummy.scale.set(a.scale[0], a.scale[1], a.scale[2]);
        dummy.updateMatrix();
        mainMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      mainMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (kuiperMeshRef.current) {
      for (let i = 0; i < kuiperData.length; i++) {
        const a = kuiperData[i];
        const theta = a.angle + t * a.speed;
        dummy.position.set(
          Math.cos(theta) * a.radius,
          a.yOffset + Math.sin(theta) * a.radius * Math.sin(a.inclination),
          Math.sin(theta) * a.radius,
        );
        dummy.rotation.set(
          a.rot[0] + t * a.spin[0],
          a.rot[1] + t * a.spin[1],
          a.rot[2] + t * a.spin[2],
        );
        dummy.scale.set(a.scale[0], a.scale[1], a.scale[2]);
        dummy.updateMatrix();
        kuiperMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      kuiperMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="asteroid-belts">
      <instancedMesh
        ref={mainMeshRef}
        args={[geometry, mainMaterial, mainCount]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={kuiperMeshRef}
        args={[geometry, kuiperMaterial, kuiperCount]}
        frustumCulled={false}
      />
    </group>
  );
}
