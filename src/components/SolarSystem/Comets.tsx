import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CometsProps {
  reducedMotion: boolean;
}

const TAIL_POINTS = 28;

interface CometFlight {
  start: THREE.Vector3;
  end: THREE.Vector3;
  elapsed: number;
  duration: number;
  cooldown: number;
  active: boolean;
}

function generateDistantTrajectory(outStart: THREE.Vector3, outEnd: THREE.Vector3) {
  // Choose a distant background chord across deep space (58-112 units from origin)
  const azimuth = Math.random() * Math.PI * 2;
  const radius = 62 + Math.random() * 44;
  const elevation = (Math.random() - 0.35) * 42;
  const span = 54 + Math.random() * 34;

  const center = new THREE.Vector3(
    Math.cos(azimuth) * radius,
    elevation,
    Math.sin(azimuth) * radius,
  );
  const tangent = new THREE.Vector3(
    -Math.sin(azimuth),
    (Math.random() - 0.5) * 0.45,
    Math.cos(azimuth),
  ).normalize();

  outStart.copy(center).addScaledVector(tangent, -span * 0.5);
  outEnd.copy(center).addScaledVector(tangent, span * 0.5);
}

/**
 * Quiet, occasional deep-space comet streaking across the distant starfield
 * every ~8–12 seconds with a pale icy-cyan coma and fading tail.
 */
export function Comets({ reducedMotion }: CometsProps) {
  const headRef = useRef<THREE.Mesh>(null);
  const flightRef = useRef<CometFlight>({
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
    elapsed: 0,
    duration: 3.4,
    cooldown: 4.5, // First subtle appearance shortly after settling in overview
    active: false,
  });

  const headPos = useMemo(() => new THREE.Vector3(), []);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const samplePos = useMemo(() => new THREE.Vector3(), []);

  const { headGeo, headMat, tailLine, tailGeo, tailMat } = useMemo(() => {
    const hGeo = new THREE.SphereGeometry(0.18, 12, 12);
    const hMat = new THREE.MeshBasicMaterial({
      color: '#E6F5FF',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const positions = new Float32Array(TAIL_POINTS * 3);
    const colors = new Float32Array(TAIL_POINTS * 3);
    const headCol = new THREE.Color('#D6F0FF');
    const midCol = new THREE.Color('#6CB8FF');
    const tmp = new THREE.Color();

    for (let i = 0; i < TAIL_POINTS; i++) {
      const f = i / (TAIL_POINTS - 1);
      const fade = Math.pow(1 - f, 2.3);
      tmp.lerpColors(headCol, midCol, f);
      colors[i * 3] = tmp.r * fade;
      colors[i * 3 + 1] = tmp.g * fade;
      colors[i * 3 + 2] = tmp.b * fade;
    }

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const tMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tLine = new THREE.Line(tGeo, tMat);

    return {
      headGeo: hGeo,
      headMat: hMat,
      tailLine: tLine,
      tailGeo: tGeo,
      tailMat: tMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      headGeo.dispose();
      headMat.dispose();
      tailGeo.dispose();
      tailMat.dispose();
    };
  }, [headGeo, headMat, tailGeo, tailMat]);

  useFrame((_, delta) => {
    if (reducedMotion) {
      headMat.opacity = 0;
      tailMat.opacity = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);
    const flight = flightRef.current;

    if (!flight.active) {
      flight.cooldown -= dt;
      if (flight.cooldown <= 0) {
        generateDistantTrajectory(flight.start, flight.end);
        flight.elapsed = 0;
        flight.duration = 2.9 + Math.random() * 1.4;
        flight.active = true;
      }
      return;
    }

    flight.elapsed += dt;
    const t = Math.min(1, flight.elapsed / flight.duration);
    headPos.lerpVectors(flight.start, flight.end, t);
    dirVec.subVectors(flight.end, flight.start).normalize();

    // Smooth fade-in and fade-out envelope so comet emerges and vanishes organically
    const envelope = Math.sin(t * Math.PI);
    const visibility = Math.pow(envelope, 0.85);

    if (headRef.current) {
      headRef.current.position.copy(headPos);
    }
    headMat.opacity = visibility * 0.92;
    tailMat.opacity = visibility * 0.72;

    const tailLength = 10.5;
    const posAttr = tailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < TAIL_POINTS; i++) {
      const f = i / (TAIL_POINTS - 1);
      samplePos.copy(headPos).addScaledVector(dirVec, -f * tailLength);
      posAttr.setXYZ(i, samplePos.x, samplePos.y, samplePos.z);
    }
    posAttr.needsUpdate = true;

    if (t >= 1) {
      flight.active = false;
      flight.cooldown = 8 + Math.random() * 4.5;
      headMat.opacity = 0;
      tailMat.opacity = 0;
    }
  });

  return (
    <group name="distant-comets">
      <mesh ref={headRef} geometry={headGeo} material={headMat} frustumCulled={false} />
      <primitive object={tailLine} frustumCulled={false} />
    </group>
  );
}
