import type { Triplet } from "@react-three/cannon";
import { Physics } from "@react-three/cannon";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import * as THREE from "three";
import { CITY_CONFIGS } from "../data/cityLevels";
import { useGameStore } from "../store/gameStore";
import { useProgressionStore } from "../store/progressionStore";
import Buildings from "./Buildings";
import CarController from "./CarController";
import FollowCamera from "./FollowCamera";
import Road from "./Road";
import RoadSigns from "./RoadSigns";
import SignSystem from "./SignSystem";
import Sky from "./Sky";
import SpeedHUD from "./SpeedHUD";
import StreetLights from "./StreetLights";
import TrafficCar, { PATH_EW_EAST, PATH_NS_SOUTH } from "./TrafficCar";
import Trees from "./Trees";

// Additional traffic paths for City 2 & 3
const PATH_NS_NORTH: Array<[number, number]> = [
  [-3.75, -250],
  [-3.75, -150],
  [-3.75, -50],
  [-3.75, 50],
  [-3.75, 150],
  [-3.75, 250],
];

const PATH_EW_WEST: Array<[number, number]> = [
  [250, -3.75],
  [150, -3.75],
  [50, -3.75],
  [-50, -3.75],
  [-150, -3.75],
  [-250, -3.75],
];

const PATH_NS_SOUTH2: Array<[number, number]> = [
  [5.625, 250],
  [5.625, 150],
  [5.625, 50],
  [5.625, -50],
  [5.625, -150],
  [5.625, -250],
];

const ALL_TRAFFIC_PATHS = [
  { path: PATH_NS_SOUTH, start: 0, color: "#e07020" },
  { path: PATH_EW_EAST, start: 2, color: "#2060c0" },
  { path: PATH_NS_NORTH, start: 3, color: "#c04060" },
  { path: PATH_EW_WEST, start: 1, color: "#20a060" },
  { path: PATH_NS_SOUTH2, start: 4, color: "#8030c0" },
];

// ─── Finish Line 3D object ────────────────────────────────────────────────────
const _finishLineGeo = new THREE.PlaneGeometry(15, 1.2);

function FinishLine({
  endpointZ,
  isActive,
}: {
  endpointZ: number;
  isActive: boolean;
}) {
  const opacity = isActive ? 0.88 : 0.22;
  const color = isActive ? "#22ff88" : "#888888";
  const emissive = isActive ? "#11aa55" : "#333333";

  return (
    <group position={[0, 0.06, endpointZ]}>
      {/* Main finish band */}
      <mesh geometry={_finishLineGeo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={isActive ? 1.2 : 0.3}
          transparent
          opacity={opacity}
          depthWrite={false}
        />
      </mesh>

      {/* Checkerboard stripes — only on active */}
      {isActive &&
        [-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].map((xPos) => (
          <mesh
            key={xPos}
            position={[xPos, 0.01, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[1.4, 1.2]} />
            <meshStandardMaterial
              color={Math.abs(xPos) % 3 === 0 ? "#ffffff" : "#22ff88"}
              emissive={Math.abs(xPos) % 3 === 0 ? "#cccccc" : "#11aa55"}
              emissiveIntensity={0.6}
              transparent
              opacity={0.65}
              depthWrite={false}
            />
          </mesh>
        ))}

      {/* Vertical poles on each side */}
      {isActive &&
        ([-7.2, 7.2] as number[]).map((xPos) => (
          <group key={xPos} position={[xPos, 0, 0]}>
            <mesh position={[0, 1.5, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 3, 8]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#88ffcc"
                emissiveIntensity={0.5}
              />
            </mesh>
            {/* Glow sphere on top */}
            <mesh position={[0, 3.1, 0]}>
              <sphereGeometry args={[0.22, 12, 12]} />
              <meshStandardMaterial
                color="#22ff88"
                emissive="#22ff88"
                emissiveIntensity={2.5}
                transparent
                opacity={0.9}
              />
            </mesh>
          </group>
        ))}
    </group>
  );
}

// ─── Finish line detector — runs every frame ──────────────────────────────────
function FinishLineDetector({
  carPosRef,
}: {
  carPosRef: React.MutableRefObject<Triplet>;
}) {
  const triggeredRef = useRef(false);
  const missionPhase = useGameStore((s) => s.missionPhase);

  // Reset the trigger whenever a mission transitions TO 'playing' so that
  // missions 2 and 3 don't auto-complete because carZ already exceeds earlier endpoints.
  const prevMissionPhaseRef = useRef<string>(missionPhase);
  if (missionPhase === "playing" && prevMissionPhaseRef.current !== "playing") {
    triggeredRef.current = false;
  }
  prevMissionPhaseRef.current = missionPhase;

  useFrame(() => {
    const state = useGameStore.getState();
    if (state.gamePhase !== "playing" || state.missionPhase !== "playing") {
      return;
    }

    const currentMission = state.missions[state.currentMissionIndex];
    if (!currentMission) return;

    const carZ = carPosRef.current[2];
    const endZ = currentMission.endpoint;

    // Car has reached or passed the finish line
    if (carZ >= endZ - 1.0 && !triggeredRef.current) {
      triggeredRef.current = true;
      state.endCurrentMission(true);
    }
  });

  return null;
}

// ─── Game loop component: timer tick + distance tracking ─────────────────────
function GameLoop() {
  const isPaused = useGameStore((s) => s.isPaused);
  const tickTimer = useGameStore((s) => s.tickTimer);
  const addDistance = useGameStore((s) => s.addDistance);

  const secondAccRef = useRef(0);

  useFrame((_, delta) => {
    if (isPaused) return;

    secondAccRef.current += delta;
    if (secondAccRef.current >= 1) {
      secondAccRef.current -= 1;
      tickTimer();
    }

    const speed = useGameStore.getState().carState.speed;
    if (speed > 0) {
      addDistance(speed * delta);
    }
  });

  return null;
}

export default function GameScene() {
  const carPosRef = useRef<Triplet>([1.875, 1.0, 30]);
  const carHeadingRef = useRef(0);
  const carSpeedRef = useRef(0);

  const resetKey = useGameStore((s) => s.resetKey);
  const activeCityId = useGameStore((s) => s.activeCityId);
  const isPaused = useGameStore((s) => s.isPaused);
  const missions = useGameStore((s) => s.missions);
  const currentMissionIndex = useGameStore((s) => s.currentMissionIndex);
  const missionPhase = useGameStore((s) => s.missionPhase);

  const cityConfig =
    CITY_CONFIGS.find((c) => c.id === activeCityId) ?? CITY_CONFIGS[0];
  const trafficSlots = ALL_TRAFFIC_PATHS.slice(0, cityConfig.trafficCount);

  void useProgressionStore;

  return (
    <div className="relative w-full h-full" data-ocid="game-canvas">
      <Canvas
        shadows
        camera={{ fov: 60, near: 0.1, far: 2000, position: [0, 5, 10] }}
        gl={{ antialias: true, alpha: false }}
        style={{ background: "#87ceeb" }}
      >
        {/* Stage 7 – Daytime sun lighting */}
        <hemisphereLight
          args={[
            "#87ceeb" as unknown as number,
            "#8b7355" as unknown as number,
            0.5,
          ]}
        />
        <directionalLight
          castShadow
          position={[50, 80, 30]}
          intensity={1.4}
          color="#ffe8b0"
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={1}
          shadow-camera-far={400}
          shadow-camera-left={-120}
          shadow-camera-right={120}
          shadow-camera-top={120}
          shadow-camera-bottom={-120}
        />

        <Sky />
        <GameLoop />

        <Suspense fallback={null}>
          <Physics
            gravity={[0, -25, 0]}
            broadphase="SAP"
            allowSleep={false}
            isPaused={isPaused}
          >
            <Road />
            <CarController
              key={resetKey}
              carPosRef={carPosRef}
              carHeadingRef={carHeadingRef}
              carSpeedRef={carSpeedRef}
            />
            <SignSystem carPosRef={carPosRef} carHeadingRef={carHeadingRef} />
            <FinishLineDetector carPosRef={carPosRef} />

            {trafficSlots.map((t, i) => (
              <TrafficCar
                key={`traffic-${i}-${resetKey}`}
                path={t.path}
                startWaypointIndex={t.start}
                bodyColor={t.color}
                carPosRef={carPosRef}
              />
            ))}
          </Physics>

          {/* Finish lines — one per mission */}
          {missions.map((m, i) => (
            <FinishLine
              key={m.id}
              endpointZ={m.endpoint}
              isActive={i === currentMissionIndex && missionPhase === "playing"}
            />
          ))}

          {/* Environment — outside Physics (no colliders needed) */}
          <Buildings />
          <StreetLights />
          <Trees />

          <RoadSigns />
        </Suspense>

        <FollowCamera
          carPosRef={carPosRef}
          carHeadingRef={carHeadingRef}
          carSpeedRef={carSpeedRef}
        />
      </Canvas>

      <SpeedHUD />
    </div>
  );
}
