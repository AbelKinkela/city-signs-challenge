/**
 * TrafficCar – AI-controlled sedan that follows a waypoint lane path.
 *
 * - Drives at 30 km/h (~8.3 m/s) using api.velocity.set() (same approach as player)
 * - Stops 2 seconds at stop signs before resuming
 * - Clamps to 40 km/h in speed-limit zones
 * - Detects collision with player (< 2.5m) → triggers penalty
 * - Respawns at first waypoint when last is passed
 */

import { useBox } from "@react-three/cannon";
import type { Triplet } from "@react-three/cannon";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { INITIAL_SIGNS } from "../store/gameStore";
import { useGameStore } from "../store/gameStore";
import CarMesh from "./CarMesh";

// ─── Waypoint paths ──────────────────────────────────────────────────────────
// Each path is [x, z] pairs at lane center. The car teleports back to [0]
// when it overshoots the last waypoint.

type WaypointPath = Array<[number, number]>;

// N-S road going southward (from +Z to -Z) in right lane (x = +3.75)
export const PATH_NS_SOUTH: WaypointPath = [
  [3.75, 250],
  [3.75, 150],
  [3.75, 50],
  [3.75, -50],
  [3.75, -150],
  [3.75, -250],
];

// E-W road going eastward (from -X to +X) in right lane (z = +3.75)
export const PATH_EW_EAST: WaypointPath = [
  [-250, 3.75],
  [-150, 3.75],
  [-50, 3.75],
  [50, 3.75],
  [150, 3.75],
  [250, 3.75],
];

// ─── Tuning ──────────────────────────────────────────────────────────────────
const AI_SPEED = 8.33; // 30 km/h in m/s
const AI_STOP_DIST = 15; // meters from stop sign to start braking
const AI_SPEED_LIMIT_DIST = 20; // meters from speed-limit sign
const AI_SPEED_LIMIT_CAP = 11.1; // 40 km/h in m/s
const COLLISION_DIST = 2.5; // meters to player for collision trigger
const WAYPOINT_REACH_DIST = 6; // meters to consider waypoint reached
const AI_DECEL_RATE = 6; // m/s² deceleration when braking

interface TrafficCarProps {
  path: WaypointPath;
  startWaypointIndex?: number;
  bodyColor?: string;
  carPosRef: React.MutableRefObject<Triplet>;
}

export default function TrafficCar({
  path,
  startWaypointIndex = 0,
  bodyColor = "#e07020",
  carPosRef,
}: TrafficCarProps) {
  const triggerCollisionPenalty = useGameStore(
    (s) => s.triggerCollisionPenalty,
  );
  const gamePhase = useGameStore((s) => s.gamePhase);

  const waypointIndexRef = useRef(startWaypointIndex);
  const aiSpeedRef = useRef(AI_SPEED);
  const aiHeadingRef = useRef(0);
  const stopTimerRef = useRef(0); // seconds remaining in stop-sign wait
  const lastCollisionRef = useRef(0); // timestamp ms — throttle collision events

  // Physics refs
  const posRef = useRef<Triplet>([
    path[startWaypointIndex][0],
    1.0,
    path[startWaypointIndex][1],
  ]);
  const velRef = useRef<Triplet>([0, 0, 0]);

  const [physicsRef, api] = useBox<THREE.Group>(() => ({
    mass: 800,
    position: [path[startWaypointIndex][0], 1.0, path[startWaypointIndex][1]],
    args: [1.8, 0.6, 4.2],
    linearDamping: 0.0,
    angularDamping: 0.999,
    allowSleep: false,
    type: "Kinematic", // AI cars don't need collision physics against the world
  }));

  useEffect(() => {
    const unsubP = api.position.subscribe((p) => {
      posRef.current = p as Triplet;
    });
    const unsubV = api.velocity.subscribe((v) => {
      velRef.current = v as Triplet;
    });
    return () => {
      unsubP();
      unsubV();
    };
  }, [api]);

  useFrame((_, delta) => {
    if (gamePhase !== "playing") {
      api.velocity.set(0, 0, 0);
      return;
    }

    const dt = Math.min(delta, 0.05);
    const [px, , pz] = posRef.current;

    // ── Waypoint navigation ─────────────────────────────────────────────────
    const idx = waypointIndexRef.current;
    const [wpX, wpZ] = path[idx];
    const dx = wpX - px;
    const dz = wpZ - pz;
    const distToWP = Math.sqrt(dx * dx + dz * dz);

    // Reached waypoint → advance
    if (distToWP < WAYPOINT_REACH_DIST) {
      const nextIdx = idx + 1;
      if (nextIdx >= path.length) {
        // Respawn at first waypoint
        waypointIndexRef.current = 0;
        api.position.set(path[0][0], 1.0, path[0][1]);
        api.velocity.set(0, 0, 0);
        aiSpeedRef.current = AI_SPEED;
        return;
      }
      waypointIndexRef.current = nextIdx;
    }

    // Heading toward current waypoint
    const targetHeading = Math.atan2(-dx, -dz);
    // Smooth heading toward target
    let dh = targetHeading - aiHeadingRef.current;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    aiHeadingRef.current += dh * 0.15;

    // ── Stop sign logic ─────────────────────────────────────────────────────
    if (stopTimerRef.current > 0) {
      stopTimerRef.current -= dt;
      api.velocity.set(0, 0, 0);
      // Lock quaternion flat during stop
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, aiHeadingRef.current, 0, "YXZ"),
      );
      api.quaternion.set(q.x, q.y, q.z, q.w);
      return;
    }

    let targetSpeed = AI_SPEED;

    // Check proximity to stop signs
    for (const sign of INITIAL_SIGNS) {
      if (sign.type !== "stop") continue;
      const sdx = sign.position[0] - px;
      const sdz = sign.position[2] - pz;
      const sDist = Math.sqrt(sdx * sdx + sdz * sdz);
      if (sDist < AI_STOP_DIST) {
        // Decelerate to 0 as we approach
        const t = sDist / AI_STOP_DIST;
        const brakingSpeed = AI_SPEED * t;
        targetSpeed = Math.min(targetSpeed, brakingSpeed);
        if (sDist < 3.0 && aiSpeedRef.current < 0.5) {
          stopTimerRef.current = 2.0; // wait 2 seconds
          targetSpeed = 0;
        }
      }
    }

    // Check speed limit signs
    for (const sign of INITIAL_SIGNS) {
      if (sign.type !== "speed_limit") continue;
      const sdx = sign.position[0] - px;
      const sdz = sign.position[2] - pz;
      const sDist = Math.sqrt(sdx * sdx + sdz * sdz);
      if (sDist < AI_SPEED_LIMIT_DIST) {
        targetSpeed = Math.min(targetSpeed, AI_SPEED_LIMIT_CAP);
      }
    }

    // ── Collision with player ───────────────────────────────────────────────
    const [plx, , plz] = carPosRef.current;
    const cdx = plx - px;
    const cdz = plz - pz;
    const collDist = Math.sqrt(cdx * cdx + cdz * cdz);
    const now = Date.now();
    if (collDist < COLLISION_DIST && now - lastCollisionRef.current > 2000) {
      lastCollisionRef.current = now;
      triggerCollisionPenalty();
    }

    // ── Smooth speed ────────────────────────────────────────────────────────
    const currentSpeed = aiSpeedRef.current;
    if (currentSpeed > targetSpeed) {
      aiSpeedRef.current = Math.max(
        currentSpeed - AI_DECEL_RATE * dt,
        targetSpeed,
      );
    } else {
      aiSpeedRef.current = Math.min(
        currentSpeed + AI_DECEL_RATE * dt,
        targetSpeed,
      );
    }

    // ── Apply velocity ──────────────────────────────────────────────────────
    const h = aiHeadingRef.current;
    const spd = aiSpeedRef.current;
    api.velocity.set(-Math.sin(h) * spd, 0, -Math.cos(h) * spd);

    // Lock to flat Y rotation
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0, h, 0, "YXZ"),
    );
    api.quaternion.set(q.x, q.y, q.z, q.w);
    api.angularVelocity.set(0, 0, 0);
  });

  return (
    <group ref={physicsRef}>
      <CarMesh bodyColor={bodyColor} />
    </group>
  );
}
