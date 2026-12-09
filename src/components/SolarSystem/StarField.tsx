import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MILKYWAY_FRAGMENT_SHADER,
  MILKYWAY_VERTEX_SHADER,
  STAR_FRAGMENT_SHADER,
  STAR_VERTEX_SHADER,
} from './shaders';

interface StarFieldProps {
  isMobile: boolean;
  reducedMotion: boolean;
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function StarField({ isMobile, reducedMotion }: StarFieldProps) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  const {
    deepGeometry,
    milkyWayGeometry,
    skyDomeGeometry,
    starMaterial,
    milkyWayMaterial,
    skyDomeMaterial,
  } = useMemo(() => {
    const rand = createSeededRandom(20261208);
    const starCount = isMobile ? 2100 : 5600;
    const milkyWayCount = isMobile ? 1600 : 4400;

    // 1. Rich multi-scale isotropic starfield
    const positions = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const colors = new Float32Array(starCount * 3);

    const palette = [
      new THREE.Color('#EEF4FF'),
      new THREE.Color('#B8D8FF'),
      new THREE.Color('#FFF5E3'),
      new THREE.Color('#FFD7A3'),
      new THREE.Color('#97C3FF'),
      new THREE.Color('#D5C8F5'),
    ];

    for (let i = 0; i < starCount; i++) {
      const r = 82 + rand() * 165;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const roll = rand();
      if (roll > 0.975) {
        sizes[i] = 3.0 + rand() * 2.2; // bright navigational hero stars
      } else if (roll > 0.85) {
        sizes[i] = 1.6 + rand() * 1.3;
      } else {
        sizes[i] = 0.65 + rand() * 1.1; // dense crisp pinprick field
      }
      phases[i] = rand() * Math.PI * 2;

      const c = palette[Math.floor(rand() * palette.length)];
      const dim = roll > 0.975 ? 0.92 + rand() * 0.08 : 0.42 + rand() * 0.56;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
    }

    const deepGeo = new THREE.BufferGeometry();
    deepGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    deepGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    deepGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    deepGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    // 2. Dense Milky Way stellar ribbon with galactic core bulge
    const mwPos = new Float32Array(milkyWayCount * 3);
    const mwSizes = new Float32Array(milkyWayCount);
    const mwPhases = new Float32Array(milkyWayCount);
    const mwColors = new Float32Array(milkyWayCount * 3);

    const mwArmPalette = [
      new THREE.Color('#7FAFFF'),
      new THREE.Color('#A6C9FF'),
      new THREE.Color('#DCE9FF'),
      new THREE.Color('#B5B2E6'),
    ];
    const mwCorePalette = [
      new THREE.Color('#FFE5BD'),
      new THREE.Color('#FFD29D'),
      new THREE.Color('#FFF2DE'),
      new THREE.Color('#E3C7A8'),
    ];

    // Align stellar band with the Milky Way sky dome plane normal
    const planeNormal = new THREE.Vector3(0.34, 0.86, -0.38).normalize();
    const uAxis = new THREE.Vector3(-0.68, 0.08, -0.73).normalize();
    uAxis.addScaledVector(planeNormal, -uAxis.dot(planeNormal)).normalize();
    const vAxis = new THREE.Vector3().crossVectors(planeNormal, uAxis).normalize();
    const tempVec = new THREE.Vector3();

    for (let i = 0; i < milkyWayCount; i++) {
      // Cluster slightly denser toward galactic core (angle ~ 0)
      let angle = rand() * Math.PI * 2;
      if (rand() < 0.36) {
        angle = (rand() + rand() - 1) * 1.15;
      }

      const coreProximity = Math.max(0, Math.cos(angle));
      const radius = 110 + rand() * 115;

      // Narrower band in arms, warmer fuller bulge near galactic core
      const gauss = (rand() + rand() + rand() - 1.5) / 1.5;
      const spreadScale = 14 + coreProximity * 16;
      const height = gauss * spreadScale;

      tempVec
        .set(0, 0, 0)
        .addScaledVector(uAxis, Math.cos(angle) * radius)
        .addScaledVector(vAxis, Math.sin(angle) * radius)
        .addScaledVector(planeNormal, height);

      mwPos[i * 3] = tempVec.x;
      mwPos[i * 3 + 1] = tempVec.y;
      mwPos[i * 3 + 2] = tempVec.z;

      const bright = rand() > 0.92;
      mwSizes[i] = bright ? 1.8 + rand() * 1.4 : 0.55 + rand() * 1.15;
      mwPhases[i] = rand() * Math.PI * 2;

      const useWarm = coreProximity > 0.45 && rand() < 0.65;
      const source = useWarm ? mwCorePalette : mwArmPalette;
      const c = source[Math.floor(rand() * source.length)];
      const dim = (0.28 + rand() * 0.52) * (0.75 + 0.35 * coreProximity);

      mwColors[i * 3] = c.r * dim;
      mwColors[i * 3 + 1] = c.g * dim;
      mwColors[i * 3 + 2] = c.b * dim;
    }

    const mwGeo = new THREE.BufferGeometry();
    mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
    mwGeo.setAttribute('aSize', new THREE.BufferAttribute(mwSizes, 1));
    mwGeo.setAttribute('aPhase', new THREE.BufferAttribute(mwPhases, 1));
    mwGeo.setAttribute('aColor', new THREE.BufferAttribute(mwColors, 3));

    // 3. Soft volumetric Milky Way nebula sky dome
    const domeGeo = new THREE.SphereGeometry(265, 36, 24);
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: MILKYWAY_VERTEX_SHADER,
      fragmentShader: MILKYWAY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pixelRatio = Math.min(gl.getPixelRatio(), 2);

    const sMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
      },
    });

    const gMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
      },
    });

    return {
      deepGeometry: deepGeo,
      milkyWayGeometry: mwGeo,
      skyDomeGeometry: domeGeo,
      starMaterial: sMat,
      milkyWayMaterial: gMat,
      skyDomeMaterial: domeMat,
    };
  }, [gl, isMobile, reducedMotion]);

  useEffect(() => {
    return () => {
      deepGeometry.dispose();
      milkyWayGeometry.dispose();
      skyDomeGeometry.dispose();
      starMaterial.dispose();
      milkyWayMaterial.dispose();
      skyDomeMaterial.dispose();
    };
  }, [
    deepGeometry,
    milkyWayGeometry,
    skyDomeGeometry,
    starMaterial,
    milkyWayMaterial,
    skyDomeMaterial,
  ]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    starMaterial.uniforms.uTime.value = t;
    milkyWayMaterial.uniforms.uTime.value = t * 0.72;
    if (groupRef.current && !reducedMotion) {
      groupRef.current.rotation.y += delta * 0.0018;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={skyDomeGeometry} material={skyDomeMaterial} frustumCulled={false} />
      <points geometry={deepGeometry} material={starMaterial} frustumCulled={false} />
      <points geometry={milkyWayGeometry} material={milkyWayMaterial} frustumCulled={false} />
    </group>
  );
}
