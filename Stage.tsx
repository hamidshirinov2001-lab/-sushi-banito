'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Studio lighting: offline image-based lighting + warm key light + cool rim. No network needed. */
export function Stage({ shadows = true, envIntensity = 0.55 }: { shadows?: boolean; envIntensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = envIntensity;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene, envIntensity]);

  return (
    <>
      <hemisphereLight args={['#fff3e0', '#1a1410', 0.35]} />
      <directionalLight
        position={[4, 8, 5]}
        intensity={2.4}
        color="#ffe2bd"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <spotLight position={[-6, 5, -4]} intensity={40} angle={0.5} penumbra={1} color="#9fc3ff" />
      <pointLight position={[0, 3, 3]} intensity={6} color="#F67626" distance={8} />
    </>
  );
}
