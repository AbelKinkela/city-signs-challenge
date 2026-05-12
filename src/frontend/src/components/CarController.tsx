/**
 * CarController – velocity-based car movement with rollover prevention.
 *
 * Every frame we:
 *  1. Extract yaw from subscribed quaternion.
 *  2. Build a pure-Y quaternion and FORCE the physics body to it (kills pitch/roll).
 *  3. Zero angular velocity on X/Z axes.
 *  4. Accumulate longitudinal speed.
 *  5. Steer by updating the flat quaternion.
 *  6. Set world-space XZ velocity from heading + speed.
 */

import { useBox } from "@react-three/cannon";
import type { Triplet } from "@react-three/cannon";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useKeyboard } from "../hooks/useKeyboard";
import { useGameStore } from "../store/gameStore";
import CarMesh from "./CarMesh";

// ─── Tuning ──────────────────────────────────────────────────────────────────
const MAX_SPEED_FWD = 22;
const MAX_SPEED_REV = 8;
const ACCEL_RATE = 12;
const BRAKE_RATE = 20;
const COAST_RATE = 5;
const STEER_RATE = 1.6;
const STEER_MIN_SPD = 0.8;

// Reusable scratch objects allocated once
const _quatScratch = new THREE.Quaternion();
const _eulerScratch = new THREE.Euler();
const _flatEuler = new THREE.Euler(0, 0, 0, "YXZ");
const _flatQuat = new THREE.Quaternion();

interface CarControllerProps {
  carPosRef: React.MutableRefObject<Triplet>;
  carHeadingRef: React.MutableRefObject<number>;
  carSpeedRef: React.MutableRefObject<number>;
}

export default function CarController({
  carPosRef,
  carHeadingRef,
  carSpeedRef,
}: CarControllerProps) {
  const keys = useKeyboard();
  const { updateCarState, updateKeys } = useGameStore();

  const velocityRef = useRef<Triplet>([0, 0, 0]);
  const quaternionRef = useRef<[number, number, number, number]>([0, 0, 0, 1]);
  const angularVelocityRef = useRef<Triplet>([0, 0, 0]);
  const localSpeedRef = useRef(0);
  const hudCounter = useRef(0);
  const logCounter = useRef(0);
  const yawRef = useRef(0);

  const [physicsRef, api] = useBox<THREE.Group>(() => ({
    mass: 800,
    position: [1.875, 1.0, 30],
    args: [1.8, 0.6, 4.2],
    linearDamping: 0.0,
    angularDamping: 0.999,
    allowSleep: false,
  }));

  useEffect(() => {
    const unsubV = api.velocity.subscribe((v) => {
      velocityRef.current = v as Triplet;
    });
    const unsubP = api.position.subscribe((p) => {
      carPosRef.current = p as Triplet;
    });
    const unsubQ = api.quaternion.subscribe((q) => {
      quaternionRef.current = q as [number, number, number, number];
    });
    const unsubAV = api.angularVelocity.subscribe((av) => {
      angularVelocityRef.current = av as Triplet;
    });
    return () => {
      unsubV();
      unsubP();
      unsubQ();
      unsubAV();
    };
  }, [api, carPosRef]);

  useFrame((_, delta) => {
    const k = keys.current;
    if (!k) return;
    const dt = Math.min(delta, 0.05);

    const vy = velocityRef.current[1];

    // ── 1. Extract current yaw from physics quaternion ────────────────
    const [qx, qy, qz, qw] = quaternionRef.current;
    _quatScratch.set(qx, qy, qz, qw);
    _eulerScratch.setFromQuaternion(_quatScratch, "YXZ");
    const heading = _eulerScratch.y;
    yawRef.current = heading;
    carHeadingRef.current = heading;

    // ── 2. EVERY FRAME: reset to pure Y-axis rotation ─────────────────
    // This zeroes out pitch (X) and roll (Z) unconditionally, not just
    // when flipping. quaternion.setFromAxisAngle(Y, currentYAngle).
    _flatEuler.set(0, heading, 0);
    _flatQuat.setFromEuler(_flatEuler);
    api.quaternion.set(_flatQuat.x, _flatQuat.y, _flatQuat.z, _flatQuat.w);

    // Also zero X/Z angular velocity every frame
    const [, avY] = angularVelocityRef.current;
    api.angularVelocity.set(0, avY * 0.85, 0);

    // ── 3. Accumulate longitudinal speed ─────────────────────────────
    let speed = localSpeedRef.current;

    if (k.forward) {
      speed = Math.min(speed + ACCEL_RATE * dt, MAX_SPEED_FWD);
    } else if (k.backward) {
      if (speed > 0.5) {
        speed = Math.max(speed - BRAKE_RATE * dt, 0);
      } else {
        speed = Math.max(speed - ACCEL_RATE * dt, -MAX_SPEED_REV);
      }
    } else if (k.brake) {
      const dir = speed > 0 ? 1 : -1;
      speed -= dir * BRAKE_RATE * 1.5 * dt;
      if (Math.abs(speed) < 0.1) speed = 0;
    } else {
      const sign = speed > 0 ? 1 : -1;
      speed -= sign * COAST_RATE * dt;
      if (Math.abs(speed) < 0.1) speed = 0;
    }
    localSpeedRef.current = speed;
    carSpeedRef.current = Math.abs(speed);

    // ── 4. Steering ──────────────────────────────────────────────────
    const absSpeed = Math.abs(speed);
    if (absSpeed > STEER_MIN_SPD && (k.left || k.right)) {
      const steerScale = Math.min(absSpeed / MAX_SPEED_FWD, 1.0) * 0.9 + 0.1;
      const yawDelta = STEER_RATE * steerScale * dt;
      const fwdSign = speed >= 0 ? 1 : -1;

      let newHeading = heading;
      if (k.left) newHeading += yawDelta * fwdSign;
      if (k.right) newHeading -= yawDelta * fwdSign;

      _flatEuler.set(0, newHeading, 0);
      _flatQuat.setFromEuler(_flatEuler);
      api.quaternion.set(_flatQuat.x, _flatQuat.y, _flatQuat.z, _flatQuat.w);
    }

    // ── 5. Set velocity from heading + speed ─────────────────────────
    const sinH = Math.sin(heading);
    const cosH = Math.cos(heading);
    const vx = -sinH * speed;
    const vz = -cosH * speed;

    api.velocity.set(vx, vy, vz);

    // ── 6. Debug log ~1/s ─────────────────────────────────────────────
    logCounter.current += 1;
    if (logCounter.current >= 60) {
      logCounter.current = 0;
      console.log(
        `[Car] speed=${speed.toFixed(2)} m/s | heading=${(heading * 57.3).toFixed(1)}° | vx=${vx.toFixed(2)} vz=${vz.toFixed(2)}`,
      );
    }

    // ── 7. HUD update ~10fps ──────────────────────────────────────────
    hudCounter.current += 1;
    if (hudCounter.current >= 6) {
      hudCounter.current = 0;
      updateCarState({
        speed: absSpeed,
        position: carPosRef.current,
        velocity: [vx, vy, vz],
        heading,
      });
      updateKeys({ ...k });
    }
  });

  return (
    <group ref={physicsRef}>
      <CarMesh />
    </group>
  );
}
