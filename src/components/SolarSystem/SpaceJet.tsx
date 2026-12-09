import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface SpaceJetProps {
  reducedMotion: boolean;
}

const TRAIL_SEGMENTS = 72;

/**
 * Smooth 3D figure-8 / grand tour curve weaving safely above and across the solar system
 * without colliding with the Sun or planetary orbits.
 */
function sampleFlightPath(t: number, out: THREE.Vector3): THREE.Vector3 {
  const x = Math.sin(t) * 24.5 + Math.cos(t * 2.0) * 4.5;
  const z = Math.sin(t * 2.0) * 16.5 - Math.cos(t) * 7.5;
  const y = 3.6 + Math.sin(t * 3.0) * 2.8 + Math.cos(t) * 1.4;
  return out.set(x, y, z);
}

export function SpaceJet({ reducedMotion }: SpaceJetProps) {
  const jetGroupRef = useRef<THREE.Group>(null);
  const glowMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const phaseRef = useRef(0.45);

  const posNow = useMemo(() => new THREE.Vector3(), []);
  const posAhead = useMemo(() => new THREE.Vector3(), []);
  const posFurther = useMemo(() => new THREE.Vector3(), []);
  const tangent = useMemo(() => new THREE.Vector3(), []);
  const nextTangent = useMemo(() => new THREE.Vector3(), []);
  const lookMatrix = useMemo(() => new THREE.Matrix4(), []);
  const targetQuat = useMemo(() => new THREE.Quaternion(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const trailSample = useMemo(() => new THREE.Vector3(), []);

  const {
    fuselageGeo,
    noseGeo,
    wingGeo,
    tailFinGeo,
    canopyGeo,
    engineGeo,
    plumeGeo,
    hullMat,
    trimMat,
    canopyMat,
    glowMat,
    trailLine,
    trailGeo,
    trailMat,
  } = useMemo(() => {
    const fGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.92, 8);
    const nGeo = new THREE.ConeGeometry(0.08, 0.42, 8);

    // Swept delta wing shape
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.28);
    wingShape.lineTo(0.72, -0.34);
    wingShape.lineTo(0.62, -0.44);
    wingShape.lineTo(0, -0.22);
    wingShape.lineTo(-0.62, -0.44);
    wingShape.lineTo(-0.72, -0.34);
    wingShape.closePath();

    const wGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.032,
      bevelEnabled: false,
    });
    wGeo.center();

    // Vertical twin stabilizer fin
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(-0.24, 0);
    finShape.lineTo(-0.34, 0.22);
    finShape.lineTo(-0.18, 0.22);
    finShape.closePath();
    const tfGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.018,
      bevelEnabled: false,
    });

    const cGeo = new THREE.SphereGeometry(0.085, 12, 10);
    const eGeo = new THREE.CylinderGeometry(0.036, 0.045, 0.14, 10);
    const pGeo = new THREE.ConeGeometry(0.042, 0.48, 10);

    const hMat = new THREE.MeshStandardMaterial({
      color: '#E8EFFA',
      roughness: 0.28,
      metalness: 0.65,
    });
    const tMat = new THREE.MeshStandardMaterial({
      color: '#344766',
      roughness: 0.45,
      metalness: 0.55,
    });
    const cMat = new THREE.MeshStandardMaterial({
      color: '#18355E',
      emissive: '#3D84D6',
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.85,
    });
    const gMat = new THREE.MeshBasicMaterial({
      color: '#72BFFF',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Dynamic fading ion exhaust trail
    const trailPositions = new Float32Array(TRAIL_SEGMENTS * 3);
    const trailColors = new Float32Array(TRAIL_SEGMENTS * 3);
    const headColor = new THREE.Color('#9ED5FF');
    const tailColor = new THREE.Color('#03050B');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const frac = i / (TRAIL_SEGMENTS - 1);
      const fade = Math.pow(1 - frac, 2.1);
      tmpColor.lerpColors(tailColor, headColor, fade);
      trailColors[i * 3] = tmpColor.r * fade;
      trailColors[i * 3 + 1] = tmpColor.g * fade;
      trailColors[i * 3 + 2] = tmpColor.b * fade;
    }

    const trGeo = new THREE.BufferGeometry();
    trGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

    const trMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trLine = new THREE.Line(trGeo, trMat);

    return {
      fuselageGeo: fGeo,
      noseGeo: nGeo,
      wingGeo: wGeo,
      tailFinGeo: tfGeo,
      canopyGeo: cGeo,
      engineGeo: eGeo,
      plumeGeo: pGeo,
      hullMat: hMat,
      trimMat: tMat,
      canopyMat: cMat,
      glowMat: gMat,
      trailLine: trLine,
      trailGeo: trGeo,
      trailMat: trMat,
    };
  }, []);

  useEffect(() => {
    glowMatRef.current = glowMat;
    return () => {
      fuselageGeo.dispose();
      noseGeo.dispose();
      wingGeo.dispose();
      tailFinGeo.dispose();
      canopyGeo.dispose();
      engineGeo.dispose();
      plumeGeo.dispose();
      hullMat.dispose();
      trimMat.dispose();
      canopyMat.dispose();
      glowMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
    };
  }, [
    fuselageGeo,
    noseGeo,
    wingGeo,
    tailFinGeo,
    canopyGeo,
    engineGeo,
    plumeGeo,
    hullMat,
    trimMat,
    canopyMat,
    glowMat,
    trailGeo,
    trailMat,
  ]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!reducedMotion) {
      phaseRef.current += dt * 0.145;
    }

    const t = phaseRef.current;
    sampleFlightPath(t, posNow);
    sampleFlightPath(t + 0.02, posAhead);
    sampleFlightPath(t + 0.06, posFurther);

    tangent.subVectors(posAhead, posNow).normalize();
    nextTangent.subVectors(posFurther, posAhead).normalize();

    // Compute subtle banking angle based on horizontal curvature
    const turnCrossY = tangent.x * nextTangent.z - tangent.z * nextTangent.x;
    const bankAngle = THREE.MathUtils.clamp(turnCrossY * 26, -0.58, 0.58);

    if (jetGroupRef.current) {
      jetGroupRef.current.position.copy(posNow);
      lookMatrix.lookAt(posAhead, posNow, upVec);
      targetQuat.setFromRotationMatrix(lookMatrix);
      jetGroupRef.current.quaternion.copy(targetQuat);
      jetGroupRef.current.rotateZ(bankAngle);
    }

    // Update trailing ion ribbon along past curve positions
    const posAttr = trailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const trailT = t - i * 0.0085;
      sampleFlightPath(trailT, trailSample);
      posAttr.setXYZ(i, trailSample.x, trailSample.y, trailSample.z);
    }
    posAttr.needsUpdate = true;

    if (glowMatRef.current) {
      const flicker = reducedMotion ? 0.85 : 0.72 + 0.25 * Math.sin(clock.getElapsedTime() * 14);
      glowMatRef.current.opacity = flicker;
    }
  });

  return (
    <group name="interstellar-space-jet">
      <primitive object={trailLine} frustumCulled={false} />

      <group ref={jetGroupRef} scale={1.15}>
        {/* Main fuselage oriented along +Z forward */}
        <mesh geometry={fuselageGeo} material={hullMat} rotation={[Math.PI / 2, 0, 0]} />
        {/* Sharp aerodynamic nose cone */}
        <mesh
          geometry={noseGeo}
          material={trimMat}
          position={[0, 0, 0.67]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Cockpit glass canopy */}
        <mesh
          geometry={canopyGeo}
          material={canopyMat}
          position={[0, 0.065, 0.18]}
          scale={[0.85, 0.65, 1.9]}
        />
        {/* Swept delta wings */}
        <mesh
          geometry={wingGeo}
          material={hullMat}
          position={[0, -0.02, -0.06]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Twin canted tail stabilizers */}
        <mesh
          geometry={tailFinGeo}
          material={trimMat}
          position={[-0.14, 0.04, -0.22]}
          rotation={[0, -Math.PI / 2, -0.22]}
        />
        <mesh
          geometry={tailFinGeo}
          material={trimMat}
          position={[0.14, 0.04, -0.22]}
          rotation={[0, -Math.PI / 2, 0.22]}
        />
        {/* Twin rear ion engine nacelles */}
        <mesh
          geometry={engineGeo}
          material={trimMat}
          position={[-0.08, -0.01, -0.49]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <mesh
          geometry={engineGeo}
          material={trimMat}
          position={[0.08, -0.01, -0.49]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Twin glowing electric-blue ion thrust plumes */}
        <mesh
          geometry={plumeGeo}
          material={glowMat}
          position={[-0.08, -0.01, -0.78]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <mesh
          geometry={plumeGeo}
          material={glowMat}
          position={[0.08, -0.01, -0.78]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </group>
    </group>
  );
}
