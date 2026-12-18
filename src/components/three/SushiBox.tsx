'use client';
import { useMemo, useRef, type ReactNode, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { lidLogo, woodTexture, leafTexture } from './textures';

export const WALL_H = 0.62;
export const FLOOR_Y = 0.14;

interface Props {
  width: number;
  depth: number;
  /** 0 = closed, 1 = open. Read every frame. */
  openRef?: MutableRefObject<number>;
  divider?: number | null; // x position of the extras compartment divider
  children?: ReactNode;
}

/** Premium matte-black delivery box with wooden tray, bamboo leaf and a hinged lid. */
export function SushiBox({ width, depth, openRef, divider = null, children }: Props) {
  const lid = useRef<THREE.Group>(null);
  const mats = useMemo(() => {
    const black = new THREE.MeshPhysicalMaterial({ color: '#24262A', roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.6 });
    const gold = new THREE.MeshPhysicalMaterial({ color: '#c9a35b', metalness: 0.75, roughness: 0.32, clearcoat: 0.5 });
    const hinoki = new THREE.MeshPhysicalMaterial({ map: woodTexture('hinoki', '#c79a69'), roughness: 0.58, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture('tray', '#b88a5c'), roughness: 0.6, clearcoat: 0.2 });
    const leaf = new THREE.MeshPhysicalMaterial({ map: leafTexture(), roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide });
    const logo = new THREE.MeshPhysicalMaterial({ map: lidLogo(), roughness: 0.5, clearcoat: 0.4 });
    const lacquer = new THREE.MeshPhysicalMaterial({ color: '#3a0000', roughness: 0.85, clearcoat: 0.15, clearcoatRoughness: 0.7, envMapIntensity: 0.15 });
    return { black, gold, wood, leaf, logo, lacquer, hinoki };
  }, []);

  useFrame(() => {
    if (lid.current && openRef) lid.current.rotation.x = -openRef.current * 1.92;
  });

  const t = 0.1;
  const W = width + t * 2;
  const D = depth + t * 2;
  const lidMats = [mats.black, mats.black, mats.logo, mats.lacquer, mats.black, mats.black];

  return (
    <group>
      {/* base */}
      <mesh position={[0, 0.05, 0]} material={mats.black} receiveShadow castShadow>
        <boxGeometry args={[W - 0.012, 0.098, D - 0.012]} />
      </mesh>
      {/* walls */}
      {[
        [0, WALL_H / 2, -D / 2 + t / 2, W, WALL_H, t],
        [0, WALL_H / 2, D / 2 - t / 2, W, WALL_H, t],
        [-W / 2 + t / 2, WALL_H / 2, 0, t, WALL_H, D],
        [W / 2 - t / 2, WALL_H / 2, 0, t, WALL_H, D],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]} material={mats.hinoki} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      ))}
      {/* gold trim on all four rims */}
      {[
        [0, D / 2 - t / 2, W, t],
        [0, -D / 2 + t / 2, W, t],
        [-W / 2 + t / 2, 0, t, D],
        [W / 2 - t / 2, 0, t, D],
      ].map(([x, z, w, d], i) => (
        <mesh key={'g' + i} position={[x, WALL_H + 0.006, z]} material={mats.gold}>
          <boxGeometry args={[w, 0.012, d]} />
        </mesh>
      ))}
      {/* wooden tray + bamboo leaf */}
      <mesh position={[0, FLOOR_Y - 0.02, 0]} material={mats.wood} receiveShadow>
        <boxGeometry args={[width, 0.04, depth]} />
      </mesh>
      <mesh position={[divider != null ? (divider - width / 2) / 2 : 0, FLOOR_Y + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.leaf} receiveShadow>
        <planeGeometry args={[(divider != null ? divider + width / 2 : width) * 0.92, depth * 0.9]} />
      </mesh>
      {divider != null && (
        <mesh position={[divider, FLOOR_Y + 0.18, 0]} material={mats.black} castShadow>
          <boxGeometry args={[0.06, 0.36, depth]} />
        </mesh>
      )}
      {/* hinged lid */}
      <group ref={lid} position={[0, WALL_H, -D / 2]}>
        <mesh position={[0, 0.05, D / 2]} material={lidMats} castShadow>
          <boxGeometry args={[W + 0.04, 0.1, D + 0.04]} />
        </mesh>
      </group>
      {children}
    </group>
  );
}
