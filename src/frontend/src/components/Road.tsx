/**
 * Stage 7 – Improved Road
 * Darker asphalt (#2a2a2a), lighter sidewalks (#c8c8c8), white lane markings,
 * double yellow center line (#ffdd00). MeshStandardMaterial roughness 0.95.
 */

import { useBox, usePlane } from "@react-three/cannon";
import type { Triplet } from "@react-three/cannon";
import { useMemo } from "react";
import type * as THREE from "three";

// ─── Constants ──────────────────────────────────────────────────────────────
export const LANE_WIDTH = 3.75;
export const LANE_COUNT = 4;
export const ROAD_HALF_W = (LANE_WIDTH * LANE_COUNT) / 2; // 7.5 m
export const ROAD_LENGTH = 600;
export const INTERSECT_SIZE = ROAD_HALF_W * 2;
export const SEGMENT_LEN = ROAD_LENGTH / 2 - ROAD_HALF_W;
export const CURB_H = 0.35;
export const CURB_W = 0.55;
export const SIDEWALK_W = 2.5;
export const SIDEWALK_H = 0.18;
export const ROAD_HALF_LEN = ROAD_LENGTH / 2; // 300 m

// Stage 7 improved colours
const ROAD_COLOR = "#2a2a2a";
const PAVEMENT_COLOR = "#252525";
const SIDEWALK_COLOR = "#c8c8c8";
const CURB_COLOR = "#888888";
const LINE_WHITE = "#ffffff";
const LINE_YELLOW = "#ffdd00";

// ─── Ground plane ────────────────────────────────────────────────────────────
function Ground() {
  const [ref] = usePlane<THREE.Mesh>(() => ({
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0],
    material: { friction: 0.5, restitution: 0.0 },
  }));
  return (
    <mesh ref={ref} receiveShadow>
      <planeGeometry args={[2000, 2000]} />
      <meshStandardMaterial color="#3a4a2a" roughness={0.95} metalness={0.0} />
    </mesh>
  );
}

// ─── Road surface ────────────────────────────────────────────────────────────
function RoadSurface({
  position,
  w,
  d,
}: {
  position: Triplet;
  w: number;
  d: number;
}) {
  return (
    <mesh receiveShadow position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial
        color={ROAD_COLOR}
        roughness={0.95}
        metalness={0.0}
      />
    </mesh>
  );
}

// ─── Sidewalk slab ───────────────────────────────────────────────────────────
function Sidewalk({
  position,
  w,
  d,
}: {
  position: Triplet;
  w: number;
  d: number;
}) {
  return (
    <mesh receiveShadow castShadow position={position}>
      <boxGeometry args={[w, SIDEWALK_H, d]} />
      <meshStandardMaterial
        color={SIDEWALK_COLOR}
        roughness={0.95}
        metalness={0.0}
      />
    </mesh>
  );
}

// ─── Physics curb ────────────────────────────────────────────────────────────
function Curb({ position, w, d }: { position: Triplet; w: number; d: number }) {
  const [ref] = useBox<THREE.Mesh>(() => ({
    type: "Static",
    position,
    args: [w, CURB_H, d],
    material: { friction: 1.0, restitution: 0.05 },
  }));
  return (
    <mesh ref={ref} receiveShadow castShadow position={position}>
      <boxGeometry args={[w, CURB_H, d]} />
      <meshStandardMaterial color={CURB_COLOR} roughness={0.9} />
    </mesh>
  );
}

// ─── Lane marking helpers ────────────────────────────────────────────────────
function SolidLineZ({
  x,
  z,
  length,
  width = 0.15,
  color = LINE_WHITE,
}: {
  x: number;
  z: number;
  length: number;
  width?: number;
  color?: string;
}) {
  return (
    <mesh position={[x, 0.015, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, length]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function SolidLineX({
  x,
  z,
  length,
  width = 0.15,
  color = LINE_WHITE,
}: {
  x: number;
  z: number;
  length: number;
  width?: number;
  color?: string;
}) {
  return (
    <mesh position={[x, 0.015, z]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
      <planeGeometry args={[width, length]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function DashedLineZ({
  x,
  zFrom,
  zTo,
  dashLen = 2.5,
  gapLen = 5,
  width = 0.12,
  color = LINE_WHITE,
}: {
  x: number;
  zFrom: number;
  zTo: number;
  dashLen?: number;
  gapLen?: number;
  width?: number;
  color?: string;
}) {
  const period = dashLen + gapLen;
  const total = Math.abs(zTo - zFrom);
  const count = Math.floor(total / period);
  const startZ = Math.min(zFrom, zTo) + dashLen / 2;

  const dashes = useMemo(
    () => Array.from({ length: count }, (_, i) => startZ + i * period),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, startZ, period],
  );

  return (
    <group>
      {dashes.map((z) => (
        <mesh key={z} position={[x, 0.015, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width, dashLen]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function DashedLineX({
  z,
  xFrom,
  xTo,
  dashLen = 2.5,
  gapLen = 5,
  width = 0.12,
  color = LINE_WHITE,
}: {
  z: number;
  xFrom: number;
  xTo: number;
  dashLen?: number;
  gapLen?: number;
  width?: number;
  color?: string;
}) {
  const period = dashLen + gapLen;
  const total = Math.abs(xTo - xFrom);
  const count = Math.floor(total / period);
  const startX = Math.min(xFrom, xTo) + dashLen / 2;

  const dashes = useMemo(
    () => Array.from({ length: count }, (_, i) => startX + i * period),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, startX, period],
  );

  return (
    <group>
      {dashes.map((x) => (
        <mesh
          key={x}
          position={[x, 0.015, z]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        >
          <planeGeometry args={[width, dashLen]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

// ─── N-S Road markings ───────────────────────────────────────────────────────
function NSRoadMarkings() {
  const halfW = ROAD_HALF_W;
  const segZ1 = ROAD_HALF_W;
  const segZ2 = ROAD_HALF_LEN;

  return (
    <group>
      {/* North segment */}
      <SolidLineZ
        x={-halfW + 0.25}
        z={(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
      />
      <SolidLineZ
        x={halfW - 0.25}
        z={(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
      />
      <SolidLineZ
        x={-0.13}
        z={(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
        color={LINE_YELLOW}
      />
      <SolidLineZ
        x={0.13}
        z={(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
        color={LINE_YELLOW}
      />
      <DashedLineZ x={-LANE_WIDTH} zFrom={segZ1} zTo={segZ2} />
      <DashedLineZ x={LANE_WIDTH} zFrom={segZ1} zTo={segZ2} />

      {/* South segment */}
      <SolidLineZ
        x={-halfW + 0.25}
        z={-(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
      />
      <SolidLineZ
        x={halfW - 0.25}
        z={-(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
      />
      <SolidLineZ
        x={-0.13}
        z={-(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
        color={LINE_YELLOW}
      />
      <SolidLineZ
        x={0.13}
        z={-(segZ1 + segZ2) / 2}
        length={segZ2 - segZ1}
        color={LINE_YELLOW}
      />
      <DashedLineZ x={-LANE_WIDTH} zFrom={-segZ1} zTo={-segZ2} />
      <DashedLineZ x={LANE_WIDTH} zFrom={-segZ1} zTo={-segZ2} />
    </group>
  );
}

// ─── E-W Road markings ───────────────────────────────────────────────────────
function EWRoadMarkings() {
  const halfW = ROAD_HALF_W;
  const segX1 = ROAD_HALF_W;
  const segX2 = ROAD_HALF_LEN;

  return (
    <group>
      {/* East segment */}
      <SolidLineX
        x={(segX1 + segX2) / 2}
        z={-halfW + 0.25}
        length={segX2 - segX1}
      />
      <SolidLineX
        x={(segX1 + segX2) / 2}
        z={halfW - 0.25}
        length={segX2 - segX1}
      />
      <SolidLineX
        x={(segX1 + segX2) / 2}
        z={-0.13}
        length={segX2 - segX1}
        color={LINE_YELLOW}
      />
      <SolidLineX
        x={(segX1 + segX2) / 2}
        z={0.13}
        length={segX2 - segX1}
        color={LINE_YELLOW}
      />
      <DashedLineX z={-LANE_WIDTH} xFrom={segX1} xTo={segX2} />
      <DashedLineX z={LANE_WIDTH} xFrom={segX1} xTo={segX2} />

      {/* West segment */}
      <SolidLineX
        x={-(segX1 + segX2) / 2}
        z={-halfW + 0.25}
        length={segX2 - segX1}
      />
      <SolidLineX
        x={-(segX1 + segX2) / 2}
        z={halfW - 0.25}
        length={segX2 - segX1}
      />
      <SolidLineX
        x={-(segX1 + segX2) / 2}
        z={-0.13}
        length={segX2 - segX1}
        color={LINE_YELLOW}
      />
      <SolidLineX
        x={-(segX1 + segX2) / 2}
        z={0.13}
        length={segX2 - segX1}
        color={LINE_YELLOW}
      />
      <DashedLineX z={-LANE_WIDTH} xFrom={-segX1} xTo={-segX2} />
      <DashedLineX z={LANE_WIDTH} xFrom={-segX1} xTo={-segX2} />
    </group>
  );
}

// ─── Stop lines ──────────────────────────────────────────────────────────────
function StopLines() {
  const edge = ROAD_HALF_W + 0.3;
  const w = ROAD_HALF_W * 2;
  return (
    <group>
      <SolidLineX x={0} z={edge} length={w} width={0.3} color={LINE_WHITE} />
      <SolidLineX x={0} z={-edge} length={w} width={0.3} color={LINE_WHITE} />
      <SolidLineZ x={edge} z={0} length={w} width={0.3} color={LINE_WHITE} />
      <SolidLineZ x={-edge} z={0} length={w} width={0.3} color={LINE_WHITE} />
    </group>
  );
}

// ─── Physics curbs ───────────────────────────────────────────────────────────
function NSCurbs() {
  const curbX1 = ROAD_HALF_W + CURB_W / 2;
  const curbX2 = -curbX1;
  const gapHalf = ROAD_HALF_W + 0.2;
  const curbLen = ROAD_HALF_LEN - gapHalf;
  const curbZCenter = gapHalf + curbLen / 2;

  return (
    <group>
      <Curb
        position={[curbX1, CURB_H / 2, curbZCenter]}
        w={CURB_W}
        d={curbLen}
      />
      <Curb
        position={[curbX2, CURB_H / 2, curbZCenter]}
        w={CURB_W}
        d={curbLen}
      />
      <Curb
        position={[curbX1, CURB_H / 2, -curbZCenter]}
        w={CURB_W}
        d={curbLen}
      />
      <Curb
        position={[curbX2, CURB_H / 2, -curbZCenter]}
        w={CURB_W}
        d={curbLen}
      />
    </group>
  );
}

function EWCurbs() {
  const curbZ1 = ROAD_HALF_W + CURB_W / 2;
  const curbZ2 = -curbZ1;
  const gapHalf = ROAD_HALF_W + 0.2;
  const curbLen = ROAD_HALF_LEN - gapHalf;
  const curbXCenter = gapHalf + curbLen / 2;

  return (
    <group>
      <Curb
        position={[curbXCenter, CURB_H / 2, curbZ1]}
        w={curbLen}
        d={CURB_W}
      />
      <Curb
        position={[curbXCenter, CURB_H / 2, curbZ2]}
        w={curbLen}
        d={CURB_W}
      />
      <Curb
        position={[-curbXCenter, CURB_H / 2, curbZ1]}
        w={curbLen}
        d={CURB_W}
      />
      <Curb
        position={[-curbXCenter, CURB_H / 2, curbZ2]}
        w={curbLen}
        d={CURB_W}
      />
    </group>
  );
}

// ─── Sidewalks ───────────────────────────────────────────────────────────────
function NSSidewalks() {
  const swX1 = ROAD_HALF_W + CURB_W + SIDEWALK_W / 2;
  const swX2 = -swX1;
  const gapHalf = ROAD_HALF_W;
  const swLen = ROAD_HALF_LEN - gapHalf;
  const swZCenter = gapHalf + swLen / 2;
  const y = SIDEWALK_H / 2;

  return (
    <group>
      <Sidewalk position={[swX1, y, swZCenter]} w={SIDEWALK_W} d={swLen} />
      <Sidewalk position={[swX2, y, swZCenter]} w={SIDEWALK_W} d={swLen} />
      <Sidewalk position={[swX1, y, -swZCenter]} w={SIDEWALK_W} d={swLen} />
      <Sidewalk position={[swX2, y, -swZCenter]} w={SIDEWALK_W} d={swLen} />
    </group>
  );
}

function EWSidewalks() {
  const swZ1 = ROAD_HALF_W + CURB_W + SIDEWALK_W / 2;
  const swZ2 = -swZ1;
  const gapHalf = ROAD_HALF_W;
  const swLen = ROAD_HALF_LEN - gapHalf;
  const swXCenter = gapHalf + swLen / 2;
  const y = SIDEWALK_H / 2;

  return (
    <group>
      <Sidewalk position={[swXCenter, y, swZ1]} w={swLen} d={SIDEWALK_W} />
      <Sidewalk position={[swXCenter, y, swZ2]} w={swLen} d={SIDEWALK_W} />
      <Sidewalk position={[-swXCenter, y, swZ1]} w={swLen} d={SIDEWALK_W} />
      <Sidewalk position={[-swXCenter, y, swZ2]} w={swLen} d={SIDEWALK_W} />
    </group>
  );
}

function IntersectionCorners() {
  const c = ROAD_HALF_W + CURB_W + SIDEWALK_W / 2;
  const y = SIDEWALK_H / 2;
  const s = CURB_W + SIDEWALK_W;
  return (
    <group>
      <Sidewalk position={[c, y, c]} w={s} d={s} />
      <Sidewalk position={[-c, y, c]} w={s} d={s} />
      <Sidewalk position={[c, y, -c]} w={s} d={s} />
      <Sidewalk position={[-c, y, -c]} w={s} d={s} />
    </group>
  );
}

function IntersectionPavement() {
  const size = INTERSECT_SIZE;
  return (
    <mesh
      receiveShadow
      position={[0, 0.005, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial
        color={PAVEMENT_COLOR}
        roughness={0.95}
        metalness={0.0}
      />
    </mesh>
  );
}

// ─── Road root ────────────────────────────────────────────────────────────────
export default function Road() {
  const segLen = ROAD_HALF_LEN - ROAD_HALF_W;
  const segCenter = ROAD_HALF_W + segLen / 2;

  return (
    <group>
      <Ground />

      {/* Road surfaces */}
      <RoadSurface
        position={[0, 0.005, segCenter]}
        w={ROAD_HALF_W * 2}
        d={segLen}
      />
      <RoadSurface
        position={[0, 0.005, -segCenter]}
        w={ROAD_HALF_W * 2}
        d={segLen}
      />
      <RoadSurface
        position={[segCenter, 0.005, 0]}
        w={segLen}
        d={ROAD_HALF_W * 2}
      />
      <RoadSurface
        position={[-segCenter, 0.005, 0]}
        w={segLen}
        d={ROAD_HALF_W * 2}
      />

      <IntersectionPavement />

      <NSRoadMarkings />
      <EWRoadMarkings />
      <StopLines />

      <NSSidewalks />
      <EWSidewalks />
      <IntersectionCorners />

      <NSCurbs />
      <EWCurbs />
    </group>
  );
}
