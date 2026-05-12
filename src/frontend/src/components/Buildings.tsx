/**
 * Buildings – instanced city buildings placed outside the sidewalks.
 * N-S road: x = ±(14-18), z = ±(20-90) avoiding intersection zone ±10.
 * Each building: random-ish width/depth/height, stone/concrete palette.
 * Windows: small dark planes at story intervals (non-instanced, batched per building).
 *
 * Performance: InstancedMesh per height class (short/medium/tall) = 3 draw calls
 * for building bodies. Windows use a single merged geometry per class.
 */

import { useMemo } from "react";
import * as THREE from "three";

// Building placement data — deterministic, no randomness at runtime
interface BuildingDef {
  x: number;
  z: number;
  w: number; // width (X)
  d: number; // depth (Z)
  h: number; // height
  colorIdx: number;
}

const BUILDING_COLORS = ["#d4c4a8", "#b8a898", "#c8b8a8", "#ddd0c0"];
const WINDOW_COLOR = "#334466";

// Generate building positions along both road arms
function generateBuildings(): BuildingDef[] {
  const buildings: BuildingDef[] = [];
  // Sizes: 3 classes — short (8-10m), medium (12-15m), tall (16-20m)
  const sizeClasses = [
    { h: 9, wRange: [6, 8], dRange: [6, 8] },
    { h: 14, wRange: [7, 10], dRange: [6, 9] },
    { h: 18, wRange: [8, 12], dRange: [7, 10] },
  ];

  // Seed-like index for deterministic variation
  let idx = 0;
  const pick = (arr: number[]) => arr[idx++ % arr.length];
  const vary = (base: number, range: [number, number]) =>
    base + pick([range[0], range[1], (range[0] + range[1]) / 2]);

  // N-S road: x = +(14-18) and -(14-18), z = 20..90 and -20..-90
  const xOffsets = [15, 17, 14, 16, 18, 15];
  const zPositions = [22, 38, 54, 70, 86];

  for (const zBase of zPositions) {
    for (const side of [1, -1]) {
      const sc = sizeClasses[idx % 3];
      buildings.push({
        x: side * xOffsets[idx % xOffsets.length],
        z: zBase,
        w: vary(0, sc.wRange as [number, number]),
        d: vary(0, sc.dRange as [number, number]),
        h: sc.h + (idx % 3) * 0.5,
        colorIdx: idx % BUILDING_COLORS.length,
      });
      idx++;

      const sc2 = sizeClasses[idx % 3];
      buildings.push({
        x: side * xOffsets[idx % xOffsets.length],
        z: -zBase,
        w: vary(0, sc2.wRange as [number, number]),
        d: vary(0, sc2.dRange as [number, number]),
        h: sc2.h + (idx % 3) * 0.5,
        colorIdx: idx % BUILDING_COLORS.length,
      });
      idx++;
    }
  }

  // E-W road: z = +(14-18) and -(14-18), x = 20..90 and -20..-90
  const zOffsets = [15, 17, 14, 16, 18, 15];
  const xPositions = [22, 38, 54, 70, 86];

  for (const xBase of xPositions) {
    for (const side of [1, -1]) {
      const sc = sizeClasses[idx % 3];
      buildings.push({
        x: xBase,
        z: side * zOffsets[idx % zOffsets.length],
        w: vary(0, sc.wRange as [number, number]),
        d: vary(0, sc.dRange as [number, number]),
        h: sc.h + (idx % 2),
        colorIdx: idx % BUILDING_COLORS.length,
      });
      idx++;

      const sc2 = sizeClasses[idx % 3];
      buildings.push({
        x: -xBase,
        z: side * zOffsets[idx % zOffsets.length],
        w: vary(0, sc2.wRange as [number, number]),
        d: vary(0, sc2.dRange as [number, number]),
        h: sc2.h + (idx % 2),
        colorIdx: idx % BUILDING_COLORS.length,
      });
      idx++;
    }
  }

  return buildings;
}

const BUILDINGS = generateBuildings();

// Group buildings by color index for instancing
function groupByColor(buildings: BuildingDef[]) {
  const groups = new Map<number, BuildingDef[]>();
  for (const b of buildings) {
    if (!groups.has(b.colorIdx)) groups.set(b.colorIdx, []);
    groups.get(b.colorIdx)!.push(b);
  }
  return groups;
}

interface InstancedBuildingGroupProps {
  buildings: BuildingDef[];
  color: string;
}

function InstancedBuildingGroup({
  buildings,
  color,
}: InstancedBuildingGroupProps) {
  const { mesh, windowMeshes } = useMemo(() => {
    // Each building has its own box geometry — we use a unit box and scale via matrix
    const dummy = new THREE.Object3D();
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.8,
      metalness: 0.05,
    });

    // Use a fixed 1×1×1 box, scale per-instance
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const instancedMesh = new THREE.InstancedMesh(geo, mat, buildings.length);
    instancedMesh.castShadow = true;
    instancedMesh.receiveShadow = true;

    buildings.forEach((b, i) => {
      dummy.position.set(b.x, b.h / 2, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, dummy.matrix);
    });
    instancedMesh.instanceMatrix.needsUpdate = true;

    // Windows: merged buffer geometry
    const windowGeo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    const STORY_H = 3.5;
    const WIN_W = 0.8;
    const WIN_H = 1.2;
    const WIN_STEP = 1.5;

    for (const b of buildings) {
      const stories = Math.floor(b.h / STORY_H);
      const colsW = Math.floor(b.w / WIN_STEP);
      const colsD = Math.floor(b.d / WIN_STEP);

      for (let s = 0; s < stories; s++) {
        const wy = b.h / 2 - b.h + s * STORY_H + STORY_H * 0.6;
        if (wy + WIN_H / 2 > b.h) continue;

        // Front (+Z) and back (-Z) faces
        for (const side of [1, -1]) {
          const faceZ = b.z + side * (b.d / 2 + 0.02);
          for (let c = 0; c < colsW; c++) {
            const wx = b.x - b.w / 2 + (c + 0.5) * WIN_STEP + WIN_STEP * 0.25;
            // Simple quad: 2 triangles
            const x0 = wx - WIN_W / 2;
            const x1 = wx + WIN_W / 2;
            const y0 = wy - WIN_H / 2;
            const y1 = wy + WIN_H / 2;
            // tri 1
            positions.push(x0, y0, faceZ, x1, y0, faceZ, x1, y1, faceZ);
            normals.push(0, 0, side, 0, 0, side, 0, 0, side);
            // tri 2
            positions.push(x0, y0, faceZ, x1, y1, faceZ, x0, y1, faceZ);
            normals.push(0, 0, side, 0, 0, side, 0, 0, side);
          }
        }

        // Left (-X) and right (+X) faces
        for (const side of [1, -1]) {
          const faceX = b.x + side * (b.w / 2 + 0.02);
          for (let c = 0; c < colsD; c++) {
            const wz = b.z - b.d / 2 + (c + 0.5) * WIN_STEP + WIN_STEP * 0.25;
            const z0 = wz - WIN_W / 2;
            const z1 = wz + WIN_W / 2;
            const y0 = wy - WIN_H / 2;
            const y1 = wy + WIN_H / 2;
            positions.push(faceX, y0, z0, faceX, y0, z1, faceX, y1, z1);
            normals.push(side, 0, 0, side, 0, 0, side, 0, 0);
            positions.push(faceX, y0, z0, faceX, y1, z1, faceX, y1, z0);
            normals.push(side, 0, 0, side, 0, 0, side, 0, 0);
          }
        }
      }
    }

    if (positions.length > 0) {
      windowGeo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      windowGeo.setAttribute(
        "normal",
        new THREE.Float32BufferAttribute(normals, 3),
      );
    }

    const windowMat = new THREE.MeshStandardMaterial({
      color: WINDOW_COLOR,
      roughness: 0.2,
      metalness: 0.6,
      emissive: new THREE.Color(WINDOW_COLOR),
      emissiveIntensity: 0.15,
    });

    const wMesh =
      positions.length > 0 ? new THREE.Mesh(windowGeo, windowMat) : null;
    if (wMesh) {
      wMesh.position.y = buildings[0] ? buildings[0].h / 2 : 0;
      wMesh.position.y = 0; // positions are absolute
    }

    return { mesh: instancedMesh, windowMeshes: wMesh };
  }, [buildings, color]);

  return (
    <group>
      <primitive object={mesh} />
      {windowMeshes && <primitive object={windowMeshes} />}
    </group>
  );
}

export default function Buildings() {
  const groups = useMemo(() => groupByColor(BUILDINGS), []);

  return (
    <group>
      {Array.from(groups.entries()).map(([colorIdx, buildings]) => (
        <InstancedBuildingGroup
          key={colorIdx}
          buildings={buildings}
          color={BUILDING_COLORS[colorIdx]}
        />
      ))}
    </group>
  );
}
