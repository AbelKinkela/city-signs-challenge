/**
 * Trees – instanced trees on sidewalks along both road arms.
 * 40 trees, 10-11m from road center.
 * Trunk: CylinderGeometry (instanced). Foliage: ConeGeometry (instanced).
 * 2 draw calls total.
 */

import { useMemo } from "react";
import * as THREE from "three";

const TRUNK_COLOR = "#5c3d2e";
const FOLIAGE_COLOR = "#2d5a1b";
const TRUNK_RADIUS = 0.2;
const TRUNK_HEIGHT = 1.5;
const FOLIAGE_RADIUS = 1.5;
const FOLIAGE_HEIGHT = 3.0;
const SIDEWALK_Y = 0.18; // sidewalk height

// Distance from road centerline to tree line
const TREE_OFFSET = 10.5; // slightly into sidewalk zone
const SPACING = 15; // metres between trees
const HALF_LEN = 270;

interface TreeDef {
  x: number;
  z: number;
}

function generateTrees(): TreeDef[] {
  const trees: TreeDef[] = [];

  // N-S arm: trees at x = ±TREE_OFFSET, varying z (skip intersection zone ±12)
  for (let z = -HALF_LEN; z <= HALF_LEN; z += SPACING) {
    if (Math.abs(z) < 12) continue;
    trees.push({ x: TREE_OFFSET, z });
    trees.push({ x: -TREE_OFFSET, z });
  }

  // E-W arm: trees at z = ±TREE_OFFSET, varying x (skip intersection zone ±12)
  for (let x = -HALF_LEN; x <= HALF_LEN; x += SPACING) {
    if (Math.abs(x) < 12) continue;
    trees.push({ x, z: TREE_OFFSET });
    trees.push({ x, z: -TREE_OFFSET });
  }

  return trees.slice(0, 60); // hard cap at 60 trees
}

const TREES = generateTrees();

export default function Trees() {
  const { trunkMesh, foliageMesh } = useMemo(() => {
    const dummy = new THREE.Object3D();

    const trunkGeo = new THREE.CylinderGeometry(
      TRUNK_RADIUS * 0.7,
      TRUNK_RADIUS,
      TRUNK_HEIGHT,
      6,
    );
    const trunkMat = new THREE.MeshStandardMaterial({
      color: TRUNK_COLOR,
      roughness: 0.9,
    });
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, TREES.length);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;

    const foliageGeo = new THREE.ConeGeometry(
      FOLIAGE_RADIUS,
      FOLIAGE_HEIGHT,
      7,
    );
    const foliageMat = new THREE.MeshStandardMaterial({
      color: FOLIAGE_COLOR,
      roughness: 0.85,
    });
    const foliageMesh = new THREE.InstancedMesh(
      foliageGeo,
      foliageMat,
      TREES.length,
    );
    foliageMesh.castShadow = true;
    foliageMesh.receiveShadow = true;

    TREES.forEach((t, i) => {
      const baseY = SIDEWALK_Y;

      // Trunk
      dummy.position.set(t.x, baseY + TRUNK_HEIGHT / 2, t.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      // Foliage — sits on top of trunk with slight overlap
      dummy.position.set(
        t.x,
        baseY + TRUNK_HEIGHT + FOLIAGE_HEIGHT / 2 - 0.3,
        t.z,
      );
      dummy.updateMatrix();
      foliageMesh.setMatrixAt(i, dummy.matrix);
    });

    trunkMesh.instanceMatrix.needsUpdate = true;
    foliageMesh.instanceMatrix.needsUpdate = true;

    return { trunkMesh, foliageMesh };
  }, []);

  return (
    <group>
      <primitive object={trunkMesh} />
      <primitive object={foliageMesh} />
    </group>
  );
}
