'use client';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface LightAnim {
  /** 0 = darkness, 1 = full cinematic lighting */
  light: number;
}

/**
 * Food-commercial lighting: soft image-based fill, a warm key spotlight from above-front (contact shadows),
 * a cool rim light from behind for separation, and a low warm bounce. Intensities follow `anim.light`.
 */
export function CinematicLights({ anim, shadows = true, shadowRes = 1024, envIntensity = 0.5, exposure = 1 }: { anim?: React.MutableRefObject<LightAnim>; shadows?: boolean; shadowRes?: number; envIntensity?: number; exposure?: number }) {
  const { gl, scene } = useThree();
  const key = useRef<THREE.SpotLight>(null);
  const rim = useRef<THREE.SpotLight>(null);
  const bounce = useRef<THREE.PointLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);

  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene, exposure]);

  useFrame(() => {
    const l = anim ? anim.current.light : 1;
    const e = l * l * (3 - 2 * l); // smoothstep
    scene.environmentIntensity = envIntensity * (0.08 + 0.92 * e);
    if (key.current) key.current.intensity = 70 * e;
    if (rim.current) rim.current.intensity = 45 * Math.max(0, e * 1.2 - 0.2);
    if (bounce.current) bounce.current.intensity = 4 * e;
    if (hemi.current) hemi.current.intensity = 0.25 * e;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={['#fff1dd', '#160f0c', 0.25]} />
      <spotLight
        ref={key}
        position={[3.5, 9, 6]}
        angle={0.42}
        penumbra={0.85}
        decay={1.6}
        distance={30}
        color="#ffe3c2"
        castShadow={shadows}
        shadow-mapSize={[shadowRes, shadowRes]}
        shadow-bias={-0.0008}
        shadow-normalBias={0.035}
        shadow-camera-near={2}
        shadow-camera-far={22}
      />
      <spotLight ref={rim} position={[-6, 5, -6]} angle={0.55} penumbra={1} decay={1.6} distance={30} color="#a9c6ff" />
      <pointLight ref={bounce} position={[0, 1.2, 4]} distance={9} decay={1.5} color="#ff9a55" />
    </>
  );
}
