/**
 * SignSystem — per-frame sign detection (full rewrite).
 *
 * TURN signs (turn_left / turn_right):
 *   1. Car enters ENTER_RADIUS (25 m) → start accumulating heading delta
 *   2. Every frame inside EVAL_RADIUS AND on-road: accumulatedDelta += |angleDiff|
 *   3. accumulatedDelta >= TURN_THRESHOLD (45°) → COMPLETE
 *   4. Car exits EVAL_RADIUS without completing → MISSED (violation)
 *
 * STOP signs:
 *   1. Car enters ENTER_RADIUS → watching
 *   2. speed < STOP_KMH (5 km/h) on-road inside zone → COMPLETE
 *   3. Car exits EVAL_RADIUS without completing → MISSED (violation)
 *
 * SPEED_LIMIT signs:
 *   1. Car enters zone → monitor speed
 *   2. Over limit + SPEED_GRACE for > SPEED_OVER_TIME seconds → VIOLATION
 *   3. Exits zone cleanly → COMPLETE (award points)
 *
 * angleDiff helper: ((a − b + 3π) mod 2π) − π  — handles wrap-around safely.
 */

import type { Triplet } from "@react-three/cannon";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { isOnRoad, useGameStore } from "../store/gameStore";
import type { RoadSign, SignType } from "../types/game";

// ─── Tunables ────────────────────────────────────────────────────────────────

const ENTER_RADIUS = 25;
const EVAL_RADIUS = 30;
const TURN_THRESHOLD = Math.PI / 4; // 45°
const STOP_KMH = 5;
const SPEED_GRACE = 5; // km/h over limit before counting
const SPEED_OVER_TIME = 1.0; // seconds before violation fires
const OFF_ROAD_COOLDOWN = 2.0;

const IS_DEV = import.meta.env.DEV;

// ─── Per-sign live state ──────────────────────────────────────────────────────

interface SignState {
  watching: boolean;
  evaluated: boolean;
  accumulatedDelta: number;
  prevHeading: number;
  speedingFor: number;
}

// ─── Pending event buffer (flushed in same setState call) ─────────────────────

interface PendingEvent {
  signId: string;
  type: SignType;
  outcome: "comply" | "violate";
  points: number;
  message: string;
  timestamp: number;
}

const _pendingEvents: PendingEvent[] = [];

function _queueEvent(
  signId: string,
  type: SignType,
  outcome: "comply" | "violate",
  points: number,
  message: string,
): void {
  _pendingEvents.push({
    signId,
    type,
    outcome,
    points,
    message,
    timestamp: Date.now(),
  });
}

function _comboMult(count: number): number {
  if (count >= 5) return 2.0;
  if (count >= 3) return 1.5;
  return 1.0;
}

function angleDiff(a: number, b: number): number {
  return ((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
}

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2);
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface SignSystemProps {
  carPosRef: React.MutableRefObject<Triplet>;
  carHeadingRef: React.MutableRefObject<number>;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function SignSystem({
  carPosRef,
  carHeadingRef,
}: SignSystemProps) {
  const signs = useGameStore((s) => s.signs);
  const gamePhase = useGameStore((s) => s.gamePhase);
  const signStates = useRef<Map<string, SignState>>(new Map());
  const lastOffRoadPenaltyAt = useRef(0);
  const triggerOffRoadPenalty = useGameStore((s) => s.triggerOffRoadPenalty);
  const debugRef = useRef<Map<string, { status: string; degrees: number }>>(
    new Map(),
  );

  useFrame((_, delta) => {
    if (gamePhase !== "playing") return;

    const [carX, , carZ] = carPosRef.current;
    const heading = carHeadingRef.current;
    const onRoad = isOnRoad(carX, carZ);

    // Off-road penalty
    if (!onRoad) {
      const now = performance.now() / 1000;
      if (now - lastOffRoadPenaltyAt.current >= OFF_ROAD_COOLDOWN) {
        triggerOffRoadPenalty();
        lastOffRoadPenaltyAt.current = now;
      }
    }

    const currentSigns = useGameStore.getState().signs;
    const storeState = useGameStore.getState();

    // Purge stale sign states
    for (const [id] of signStates.current) {
      if (!currentSigns.find((s) => s.id === id)) {
        signStates.current.delete(id);
        debugRef.current.delete(id);
      }
    }

    const signUpdates: Array<{ id: string } & Partial<RoadSign>> = [];
    let scoreChange = 0;
    let comboCount = storeState.combo.count;
    let violations = storeState.violationCount;
    let newSignsFollowed = storeState.signsFollowed;
    let anythingChanged = false;

    for (const sign of currentSigns) {
      if (sign.triggered) {
        signStates.current.delete(sign.id);
        debugRef.current.delete(sign.id);
        continue;
      }

      const d = dist2D(carX, carZ, sign.position[0], sign.position[2]);

      // Init state on first encounter
      if (!signStates.current.has(sign.id)) {
        signStates.current.set(sign.id, {
          watching: false,
          evaluated: false,
          accumulatedDelta: 0,
          prevHeading: heading,
          speedingFor: 0,
        });
      }

      const ss = signStates.current.get(sign.id)!;

      // Enter zone
      if (d < ENTER_RADIUS && !ss.watching) {
        ss.watching = true;
        ss.prevHeading = heading;
        ss.accumulatedDelta = 0;
        ss.speedingFor = 0;
        signUpdates.push({ id: sign.id, active: true });
        anythingChanged = true;
      }

      if (!ss.watching || ss.evaluated) continue;

      // Exit zone without completing → MISSED
      if (d > EVAL_RADIUS) {
        ss.evaluated = true;
        anythingChanged = true;
        if (
          sign.type === "stop" ||
          sign.type === "turn_left" ||
          sign.type === "turn_right"
        ) {
          violations += 1;
          comboCount = 0;
          const missMsg =
            sign.type === "stop"
              ? "✗ Missed the stop sign! -20"
              : "✗ Missed the turn! -20";
          _queueEvent(sign.id, sign.type, "violate", -20, missMsg);
          scoreChange -= 20;
          if (IS_DEV)
            debugRef.current.set(sign.id, {
              status: "missed",
              degrees: Math.round((ss.accumulatedDelta * 180) / Math.PI),
            });
        } else if (sign.type === "speed_limit") {
          // Speed zone passed cleanly (no prior violation → award points)
          comboCount += 1;
          newSignsFollowed += 1;
          const mult = _comboMult(comboCount);
          const pts = Math.round(20 * mult);
          scoreChange += pts;
          const comboStr = mult > 1 ? ` ×${mult} COMBO! (+${pts})` : ` +${pts}`;
          _queueEvent(
            sign.id,
            sign.type,
            "comply",
            pts,
            `✓ Speed OK!${comboStr}`,
          );
          if (IS_DEV)
            debugRef.current.set(sign.id, { status: "completed", degrees: 0 });
        }
        signUpdates.push({ id: sign.id, triggered: true, active: false });
        continue;
      }

      // Skip per-sign eval when off-road
      if (!onRoad) continue;

      // ── Turn signs ────────────────────────────────────────────────────────
      if (sign.type === "turn_left" || sign.type === "turn_right") {
        const frameDelta = Math.abs(angleDiff(heading, ss.prevHeading));
        ss.accumulatedDelta += frameDelta;
        ss.prevHeading = heading;

        if (IS_DEV) {
          debugRef.current.set(sign.id, {
            status: "watching",
            degrees: Math.round((ss.accumulatedDelta * 180) / Math.PI),
          });
        }

        if (ss.accumulatedDelta >= TURN_THRESHOLD) {
          ss.evaluated = true;
          anythingChanged = true;
          comboCount += 1;
          newSignsFollowed += 1;
          const mult = _comboMult(comboCount);
          const pts = Math.round(30 * mult);
          scoreChange += pts;
          const comboStr = mult > 1 ? ` ×${mult} COMBO! (+${pts})` : ` +${pts}`;
          _queueEvent(
            sign.id,
            sign.type,
            "comply",
            pts,
            `✓ Turned correctly!${comboStr}`,
          );
          signUpdates.push({ id: sign.id, triggered: true, active: false });
          if (IS_DEV)
            debugRef.current.set(sign.id, {
              status: "completed",
              degrees: Math.round((ss.accumulatedDelta * 180) / Math.PI),
            });
        }
        continue;
      }

      // ── Stop signs ────────────────────────────────────────────────────────
      if (sign.type === "stop") {
        const speedKmh = useGameStore.getState().carState.speed * 3.6;
        if (IS_DEV)
          debugRef.current.set(sign.id, {
            status: "watching",
            degrees: Math.round(speedKmh),
          });

        if (speedKmh < STOP_KMH) {
          ss.evaluated = true;
          anythingChanged = true;
          comboCount += 1;
          newSignsFollowed += 1;
          const mult = _comboMult(comboCount);
          const pts = Math.round(50 * mult);
          scoreChange += pts;
          const comboStr = mult > 1 ? ` ×${mult} COMBO! (+${pts})` : ` +${pts}`;
          _queueEvent(
            sign.id,
            sign.type,
            "comply",
            pts,
            `✓ Stopped correctly!${comboStr}`,
          );
          signUpdates.push({ id: sign.id, triggered: true, active: false });
          if (IS_DEV)
            debugRef.current.set(sign.id, {
              status: "completed",
              degrees: Math.round(speedKmh),
            });
        }
        continue;
      }

      // ── Speed limit signs ─────────────────────────────────────────────────
      if (sign.type === "speed_limit" && sign.speedLimit !== undefined) {
        const speedKmh = useGameStore.getState().carState.speed * 3.6;
        const overBy = speedKmh - (sign.speedLimit + SPEED_GRACE);

        if (overBy > 0) {
          ss.speedingFor += delta;
          if (IS_DEV)
            debugRef.current.set(sign.id, {
              status: `speeding ${Math.round(speedKmh)}`,
              degrees: Math.round(ss.speedingFor * 10),
            });

          if (ss.speedingFor >= SPEED_OVER_TIME) {
            ss.evaluated = true;
            anythingChanged = true;
            violations += 1;
            comboCount = 0;
            scoreChange -= 20;
            _queueEvent(
              sign.id,
              sign.type,
              "violate",
              -20,
              `✗ Too fast! ${Math.round(speedKmh)}/${sign.speedLimit} km/h -20`,
            );
            signUpdates.push({ id: sign.id, triggered: true, active: false });
          }
        } else {
          ss.speedingFor = Math.max(0, ss.speedingFor - delta * 0.5);
          if (IS_DEV)
            debugRef.current.set(sign.id, {
              status: `ok ${Math.round(speedKmh)}`,
              degrees: 0,
            });
        }
      }
    }

    // ── Flush changes to store ────────────────────────────────────────────
    if (anythingChanged || scoreChange !== 0) {
      const snap = useGameStore.getState();
      const updatedSigns = snap.signs.map((sign) => {
        const upd = signUpdates.find((u) => u.id === sign.id);
        return upd ? { ...sign, ...upd } : sign;
      });

      const newTotal = snap.score.total + scoreChange;
      const rawPhase =
        violations >= snap.maxViolations ? ("failed" as const) : snap.gamePhase;
      const allDone = updatedSigns.every((s) => s.triggered);
      const finalPhase =
        rawPhase === "playing" && allDone ? ("completed" as const) : rawPhase;
      const flushedEvents = _pendingEvents.splice(0);

      useGameStore.setState({
        signs: updatedSigns,
        score: {
          total: newTotal,
          events: [...flushedEvents, ...snap.score.events].slice(0, 8),
        },
        combo: { count: comboCount, multiplier: _comboMult(comboCount) },
        violationCount: violations,
        gamePhase: finalPhase,
        signsFollowed: newSignsFollowed,
        offRoad: !onRoad,
        activeSignId:
          updatedSigns.find((s) => s.active && !s.triggered)?.id ?? null,
      });
    } else if (useGameStore.getState().offRoad !== !onRoad) {
      useGameStore.setState({ offRoad: !onRoad });
    }
  });

  // Debug overlays — dev only
  if (!IS_DEV) return null;

  return (
    <>
      {signs
        .filter((s) => !s.triggered && signStates.current.get(s.id)?.watching)
        .map((sign) => {
          const dbg = debugRef.current.get(sign.id);
          if (!dbg) return null;
          return (
            <Html
              key={sign.id}
              position={[sign.position[0], 3.5, sign.position[2]]}
              center
              style={{ pointerEvents: "none" }}
            >
              <div
                style={{
                  background: "rgba(0,0,0,0.8)",
                  color: "#fff",
                  fontSize: 11,
                  padding: "2px 6px",
                  borderRadius: 4,
                  whiteSpace: "nowrap",
                  fontFamily: "monospace",
                }}
              >
                <div style={{ color: "#facc15" }}>
                  {sign.type.replace("_", " ").toUpperCase()}
                </div>
                <div>status: {dbg.status}</div>
                <div>
                  {sign.type === "stop"
                    ? `speed: ${dbg.degrees} km/h`
                    : sign.type === "speed_limit"
                      ? `over: ${(dbg.degrees / 10).toFixed(1)}s`
                      : `turned: ${dbg.degrees}°`}
                </div>
              </div>
            </Html>
          );
        })}
    </>
  );
}
