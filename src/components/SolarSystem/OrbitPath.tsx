import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface OrbitPathProps {
  radius: number;
  inclination: number;
  accentColor: string;
  isHighlighted: boolean;
  isDimmed: boolean;
}

export function OrbitPath({
  radius,
  inclination,
  accentColor,
  isHighlighted,
  isDimmed,
}: OrbitPathProps) {
  const { lineLoop, geometry, material } = useMemo(() => {
    const segments = 144;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const y = Math.sin(theta) * radius * Math.sin(inclination);
      points.push(new THREE.Vector3(x, y, z));
    }

    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#7B93B2'),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const loop = new THREE.LineLoop(geo, mat);

    return { lineLoop: loop, geometry: geo, material: mat };
  }, [radius, inclination]);

  const defaultColor = useMemo(() => new THREE.Color('#6F87A6'), []);
  const highlightColor = useMemo(() => new THREE.Color(accentColor), [accentColor]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    const targetOpacity = isHighlighted ? 0.68 : isDimmed ? 0.08 : 0.22;
    const targetColor = isHighlighted ? highlightColor : defaultColor;
    const step = Math.min(1, delta * 5.5);

    material.opacity += (targetOpacity - material.opacity) * step;
    material.color.lerp(targetColor, step);
  });

  return <primitive object={lineLoop} />;
}
