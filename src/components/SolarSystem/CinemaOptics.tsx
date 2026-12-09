import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

interface CinemaOpticsProps {
  enabled: boolean;
}

/**
 * Restrained 70mm IMAX optical post-processing pipeline:
 * selective HDR UnrealBloomPass on incandescent highlights (Sun core, Black Hole
 * photon ring, Space Jet ion plumes, Earth night lights, and bright stars).
 *
 * Uses a StrictMode-safe useEffect lifecycle (never reuses disposed targets)
 * and a standard HalfFloatType target (samples: 0) so UnrealBloomPass can
 * safely read and blend back into readBuffer without MSAA resolve flicker.
 */
function ActiveCinemaComposer() {
  const { gl, scene, camera, size } = useThree();
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const sizeRef = useRef(size);

  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  // StrictMode-safe creation & disposal of the post-processing pipeline
  useEffect(() => {
    const pixelRatio = Math.min(gl.getPixelRatio(), 2);
    const width = Math.max(1, sizeRef.current.width);
    const height = Math.max(1, sizeRef.current.height);

    const target = new THREE.WebGLRenderTarget(
      Math.floor(width * pixelRatio),
      Math.floor(height * pixelRatio),
      {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        samples: 0,
      },
    );

    const composer = new EffectComposer(gl, target);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);

    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.42, // restrained 70mm halation strength
      0.58, // soft wide filmic radius
      0.82, // selective threshold: only bright incandescent highlights bloom
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    composerRef.current = composer;
    bloomPassRef.current = bloomPass;

    return () => {
      composerRef.current = null;
      bloomPassRef.current = null;
      renderPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      composer.dispose();
      target.dispose();
    };
  }, [gl, scene, camera]);

  // Resize composer cleanly without rebuilding passes
  useEffect(() => {
    const composer = composerRef.current;
    const bloomPass = bloomPassRef.current;
    if (!composer || !bloomPass) return;

    const pixelRatio = Math.min(gl.getPixelRatio(), 2);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(size.width, size.height);
    bloomPass.resolution.set(size.width, size.height);
  }, [gl, size.width, size.height]);

  // Priority 1 takes over rendering cleanly from R3F's default render loop
  useFrame(() => {
    if (composerRef.current) {
      composerRef.current.render();
    } else {
      gl.render(scene, camera);
    }
  }, 1);

  return null;
}

export function CinemaOptics({ enabled }: CinemaOpticsProps) {
  if (!enabled) return null;
  return <ActiveCinemaComposer />;
}
