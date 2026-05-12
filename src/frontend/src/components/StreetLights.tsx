/**
 * StreetLights – instanced lamp posts along both road arms.
 * 20 posts every ~40m, 10m from road center on both sides.
 * Pole: CylinderGeometry, instanced. Bulb sphere at top with emissive glow.
 * Max 12 PointLights (every other post) for performance.
 */

import { useMemo } from "react";
import * as THREE from "three";

const POLE_COLOR = "#666666";
const BULB_COLOR = "#ffffaa";
const LIGHT_COLOR = "#ffffc0";
const POLE_RADIUS = 0.15;
const POLE_HEIGHT = 6.0;
const BULB_RADIUS = 0.4;
const LIGHT_INTENSITY = 0.6;
const LIGHT_DISTANCE = 22;
const ROAD_OFFSET = 10; // metres from road center
const SPACING = 40; // metres between posts
const HALF_LEN = 280; // how far along each arm

interface LightPost {
  x: number;
  z: number;
  key: string;
  hasLight: boolean;
}

function generatePosts(): LightPost[] {
  const posts: LightPost[] = [];
  let idx = 0;

  // N-S arm: posts at x = ±ROAD_OFFSET, varying z
  for (let z = -HALF_LEN; z <= HALF_LEN; z += SPACING) {
    for (const side of [1, -1]) {
      const hasLight = idx % 2 === 0;
      posts.push({
        x: side * ROAD_OFFSET,
        z,
        key: `ns-${side}-${z}`,
        hasLight,
      });
      idx++;
    }
  }

  // E-W arm: posts at z = ±ROAD_OFFSET, varying x
  for (let x = -HALF_LEN; x <= HALF_LEN; x += SPACING) {
    for (const side of [1, -1]) {
      const hasLight = idx % 2 === 0;
      posts.push({
        x,
        z: side * ROAD_OFFSET,
        key: `ew-${side}-${x}`,
        hasLight,
      });
      idx++;
    }
  }

  return posts;
}

const POSTS = generatePosts();

export default function StreetLights() {
  const { polesMesh, bulbsMesh } = useMemo(() => {
    const dummy = new THREE.Object3D();

    // Poles (instanced)
    const poleGeo = new THREE.CylinderGeometry(
      POLE_RADIUS,
      POLE_RADIUS * 1.3,
      POLE_HEIGHT,
      8,
    );
    const poleMat = new THREE.MeshStandardMaterial({
      color: POLE_COLOR,
      roughness: 0.7,
      metalness: 0.5,
    });
    const polesMesh = new THREE.InstancedMesh(poleGeo, poleMat, POSTS.length);
    polesMesh.castShadow = true;

    // Bulbs (instanced)
    const bulbGeo = new THREE.SphereGeometry(BULB_RADIUS, 8, 6);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: BULB_COLOR,
      emissive: new THREE.Color(BULB_COLOR),
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.1,
    });
    const bulbsMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, POSTS.length);

    POSTS.forEach((p, i) => {
      // Pole: centred at POLE_HEIGHT/2 above ground
      dummy.position.set(p.x, POLE_HEIGHT / 2, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      polesMesh.setMatrixAt(i, dummy.matrix);

      // Bulb: at top of pole
      dummy.position.set(p.x, POLE_HEIGHT + BULB_RADIUS, p.z);
      dummy.updateMatrix();
      bulbsMesh.setMatrixAt(i, dummy.matrix);
    });

    polesMesh.instanceMatrix.needsUpdate = true;
    bulbsMesh.instanceMatrix.needsUpdate = true;

    return { polesMesh, bulbsMesh };
  }, []);

  // PointLights — only for posts with hasLight flag (max 12)
  const lightPosts = useMemo(
    () => POSTS.filter((p) => p.hasLight).slice(0, 12),
    [],
  );

  return (
    <group>
      <primitive object={polesMesh} />
      <primitive object={bulbsMesh} />
      {lightPosts.map((p) => (
        <pointLight
          key={p.key}
          position={[p.x, POLE_HEIGHT + BULB_RADIUS, p.z]}
          color={LIGHT_COLOR}
          intensity={LIGHT_INTENSITY}
          distance={LIGHT_DISTANCE}
          decay={2}
          castShadow={false}
        />
      ))}
    </group>
  );
}
