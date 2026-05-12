import type { Triplet } from "@react-three/cannon";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

interface FollowCameraProps {
  carPosRef: React.MutableRefObject<Triplet>;
  carHeadingRef: React.MutableRefObject<number>;
  carSpeedRef: React.MutableRefObject<number>;
}

const MAX_SPEED_FWD = 22;
const CAMERA_HEIGHT_LOW = 4.5;
const CAMERA_HEIGHT_HIGH = 6.5;
const CAMERA_OFFSET_BACK = 10;
// Double-lerp: smoothedTarget moves at 0.15 toward ideal, camera moves at 0.12
// toward smoothedTarget. This eliminates physics-noise jitter.
const POS_LERP = 0.12;
const SMOOTH_TARGET_LERP = 0.15;
const ROT_LERP = 0.06;

const lookAtTarget = new THREE.Vector3();

export default function FollowCamera({
  carPosRef,
  carHeadingRef,
  carSpeedRef,
}: FollowCameraProps) {
  const { camera } = useThree();
  const smoothHeading = useRef(0);
  const smoothHeight = useRef(CAMERA_HEIGHT_LOW);
  // Extra intermediate target that absorbs physics noise before the camera lerps to it
  const smoothedTarget = useRef(new THREE.Vector3(0, 5, 10));

  useFrame(() => {
    const [tx, ty, tz] = carPosRef.current;
    const targetHeading = carHeadingRef.current;
    const speed = carSpeedRef.current;

    // ── Smooth heading lerp with wrap-around correction ──────────────────────
    let dh = targetHeading - smoothHeading.current;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    smoothHeading.current += dh * ROT_LERP;

    // ── Speed-based camera height ────────────────────────────────────────────
    const speedT = Math.min(Math.abs(speed) / MAX_SPEED_FWD, 1.0);
    const targetHeight =
      CAMERA_HEIGHT_LOW + speedT * (CAMERA_HEIGHT_HIGH - CAMERA_HEIGHT_LOW);
    smoothHeight.current += (targetHeight - smoothHeight.current) * 0.05;

    const sinH = Math.sin(smoothHeading.current);
    const cosH = Math.cos(smoothHeading.current);

    // Ideal camera position based on car state
    const idealX = tx + sinH * CAMERA_OFFSET_BACK;
    const idealY = ty + smoothHeight.current;
    const idealZ = tz + cosH * CAMERA_OFFSET_BACK;

    // Step 1: smoothedTarget slowly tracks the ideal position (absorbs jitter)
    smoothedTarget.current.x +=
      (idealX - smoothedTarget.current.x) * SMOOTH_TARGET_LERP;
    smoothedTarget.current.y +=
      (idealY - smoothedTarget.current.y) * SMOOTH_TARGET_LERP;
    smoothedTarget.current.z +=
      (idealZ - smoothedTarget.current.z) * SMOOTH_TARGET_LERP;

    // Step 2: camera lerps toward the already-smoothed target
    camera.position.x +=
      (smoothedTarget.current.x - camera.position.x) * POS_LERP;
    camera.position.y +=
      (smoothedTarget.current.y - camera.position.y) * POS_LERP;
    camera.position.z +=
      (smoothedTarget.current.z - camera.position.z) * POS_LERP;

    // Look at a point slightly above the car center
    lookAtTarget.set(tx, ty + 0.8, tz);
    camera.lookAt(lookAtTarget);
  });

  return null;
}
