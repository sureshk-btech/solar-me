import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelestialBodyConfig } from '../../types/orbit';
import {
  CORONA_FRAGMENT_SHADER,
  CORONA_VERTEX_SHADER,
  SUN_FRAGMENT_SHADER,
  SUN_VERTEX_SHADER,
} from './shaders';

interface SunProps {
  config: CelestialBodyConfig;
  isSelected: boolean;
  isHovered: boolean;
  hasActiveSelection: boolean;
  introProgress: number;
  reducedMotion: boolean;
  isMobile: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  registerPosition: (id: string, pos: THREE.Vector3) => void;
}

export function Sun({
  config,
  isSelected,
  isHovered,
  hasActiveSelection,
  introProgress,
  reducedMotion,
  isMobile,
  onSelect,
  onHover,
  registerPosition,
}: SunProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const originRef = useRef(new THREE.Vector3(0, 0, 0));

  const segments = isMobile ? 36 : 56;

  const {
    sunMaterial,
    innerCoronaMaterial,
    outerCoronaMaterial,
    sphereGeo,
    innerCoronaGeo,
    outerCoronaGeo,
  } =
    useMemo(() => {
      const sGeo = new THREE.SphereGeometry(config.size, segments, segments);
      const icGeo = new THREE.SphereGeometry(config.size * 1.18, 32, 32);
      const ocGeo = new THREE.SphereGeometry(config.size * 1.46, 32, 32);

      const sMat = new THREE.ShaderMaterial({
        vertexShader: SUN_VERTEX_SHADER,
        fragmentShader: SUN_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.78 },
        },
      });

      const icMat = new THREE.ShaderMaterial({
        vertexShader: CORONA_VERTEX_SHADER,
        fragmentShader: CORONA_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        uniforms: {
          uColor: { value: new THREE.Color('#FFAA44') },
          uOpacity: { value: 0.36 },
        },
      });

      const ocMat = new THREE.ShaderMaterial({
        vertexShader: CORONA_VERTEX_SHADER,
        fragmentShader: CORONA_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        uniforms: {
          uColor: { value: new THREE.Color('#E8681E') },
          uOpacity: { value: 0.16 },
        },
      });

      return {
        sunMaterial: sMat,
        innerCoronaMaterial: icMat,
        outerCoronaMaterial: ocMat,
        sphereGeo: sGeo,
        innerCoronaGeo: icGeo,
        outerCoronaGeo: ocGeo,
      };
    }, [config.size, segments]);

  useEffect(() => {
    registerPosition(config.id, originRef.current);
  }, [config.id, registerPosition]);

  useEffect(() => {
    return () => {
      sphereGeo.dispose();
      innerCoronaGeo.dispose();
      outerCoronaGeo.dispose();
      sunMaterial.dispose();
      innerCoronaMaterial.dispose();
      outerCoronaMaterial.dispose();
    };
  }, [
    sphereGeo,
    innerCoronaGeo,
    outerCoronaGeo,
    sunMaterial,
    innerCoronaMaterial,
    outerCoronaMaterial,
  ]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (!reducedMotion) {
      sunMaterial.uniforms.uTime.value = t;
    }

    const emergence = Math.max(0.08, Math.min(1, introProgress));
    const pulse = reducedMotion ? 0 : Math.sin(t * 1.4) * config.animation.ambientPulse;
    const targetScale =
      (isHovered && !isSelected ? config.animation.hoverScale : 1) *
      (0.35 + 0.65 * emergence) +
      pulse * 0.25;

    if (groupRef.current) {
      const s = groupRef.current.scale.x + (targetScale - groupRef.current.scale.x) * Math.min(1, delta * 6);
      groupRef.current.scale.setScalar(s);
    }

    if (meshRef.current && !reducedMotion) {
      meshRef.current.rotation.y += delta * config.rotationSpeed;
    }

    sunMaterial.uniforms.uIntensity.value =
      (0.18 + 0.6 * emergence) * (isHovered ? 1.1 : 1.0);
    innerCoronaMaterial.uniforms.uOpacity.value =
      (isHovered ? 0.48 : 0.34) * emergence;
    outerCoronaMaterial.uniforms.uOpacity.value =
      (isHovered ? 0.22 : 0.15) * emergence;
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
    <group ref={groupRef} position={[0, 0, 0]} name={`celestial-${config.id}`}>
      {/* Primary solar point light illuminating all planets with cinematic reach */}
      <pointLight
        color="#FFEAD0"
        intensity={7.8 * Math.max(0.2, introProgress)}
        distance={195}
        decay={0.13}
      />
      <pointLight
        color="#FFAE52"
        intensity={2.4 * Math.max(0.2, introProgress)}
        distance={55}
        decay={0.9}
      />

      <mesh
        ref={meshRef}
        geometry={sphereGeo}
        material={sunMaterial}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      <mesh geometry={innerCoronaGeo} material={innerCoronaMaterial} />
      <mesh geometry={outerCoronaGeo} material={outerCoronaMaterial} />

      {isHovered && !hasActiveSelection && !isMobile && (
        <Html
          position={[0, config.size + 0.95, 0]}
          center
          distanceFactor={26}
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
