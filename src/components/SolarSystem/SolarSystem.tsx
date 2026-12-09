import { useCallback } from 'react';
import * as THREE from 'three';
import type { CelestialBodyConfig } from '../../types/orbit';
import { AsteroidBelt } from './AsteroidBelt';
import { AsteroidStream } from './AsteroidStream';
import { BlackHole } from './BlackHole';
import { Comets } from './Comets';
import { OrbitPath } from './OrbitPath';
import { Planet } from './Planet';
import { SpaceJet } from './SpaceJet';
import { StarField } from './StarField';
import { Sun } from './Sun';

interface SolarSystemProps {
  bodies: CelestialBodyConfig[];
  activeId: string | null;
  hoveredId: string | null;
  introProgress: number;
  reducedMotion: boolean;
  isMobile: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  bodyPositionsRef: React.MutableRefObject<Record<string, THREE.Vector3>>;
}

export function SolarSystem({
  bodies,
  activeId,
  hoveredId,
  introProgress,
  reducedMotion,
  isMobile,
  onSelect,
  onHover,
  bodyPositionsRef,
}: SolarSystemProps) {
  const registerPosition = useCallback(
    (id: string, pos: THREE.Vector3) => {
      if (!bodyPositionsRef.current[id]) {
        bodyPositionsRef.current[id] = pos.clone();
      } else {
        bodyPositionsRef.current[id].copy(pos);
      }
    },
    [bodyPositionsRef],
  );

  const activeAsteroidFlow = activeId
    ? bodies.find((b) => b.id === activeId)?.surface.asteroidFlow ?? null
    : null;

  return (
    <group>
      {/* Subtle deep-space ambient + cool cosmic rim fill so night hemispheres stay atmospheric */}
      <ambientLight intensity={0.42} color="#9BBCE6" />
      <hemisphereLight args={['#C8DFFA', '#0D182D', 0.38]} />

      <StarField isMobile={isMobile} reducedMotion={reducedMotion} />
      <BlackHole reducedMotion={reducedMotion} />
      <Comets reducedMotion={reducedMotion} />
      <AsteroidBelt isMobile={isMobile} reducedMotion={reducedMotion} />
      <AsteroidStream
        mode={activeAsteroidFlow}
        isMobile={isMobile}
        reducedMotion={reducedMotion}
      />
      <SpaceJet reducedMotion={reducedMotion} />

      {bodies.map((body) => {
        const isSelected = activeId === body.id;
        const isHovered = hoveredId === body.id;

        if (body.isStar) {
          return (
            <Sun
              key={body.id}
              config={body}
              isSelected={isSelected}
              isHovered={isHovered}
              hasActiveSelection={Boolean(activeId)}
              introProgress={introProgress}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              onSelect={onSelect}
              onHover={onHover}
              registerPosition={registerPosition}
            />
          );
        }

        return (
          <group key={body.id}>
            <OrbitPath
              radius={body.orbitRadius}
              inclination={body.orbitInclination}
              accentColor={body.accentColor}
              isHighlighted={isSelected || isHovered}
              isDimmed={Boolean(activeId) && !isSelected}
            />
            <Planet
              config={body}
              isSelected={isSelected}
              isHovered={isHovered}
              hasActiveSelection={Boolean(activeId)}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              onSelect={onSelect}
              onHover={onHover}
              registerPosition={registerPosition}
            />
          </group>
        );
      })}
    </group>
  );
}
