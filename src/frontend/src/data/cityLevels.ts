/**
 * City level definitions for Stage 6 – City Progression System.
 *
 * City 1 (Easy):   Straight roads, few signs, low traffic
 * City 2 (Medium): More intersections, more signs, moderate traffic
 * City 3 (Hard):   Complex road layout, many signs, heavy traffic
 *
 * Road layout (same for all cities):
 *   N-S road: x ∈ [-7.5, 7.5],  z ∈ (-∞, +∞)
 *   E-W road: z ∈ [-7.5, 7.5],  x ∈ (-∞, +∞)
 *   Intersection at origin.
 * Signs sit at x: ±9.2 (N-S road sides) or z: ±9.2 (E-W road sides).
 *
 * Car spawns at Z=30, drives in the positive-Z direction.
 * Mission endpoints: M1=Z100, M2=Z200, M3=Z290
 */

import type { Mission, RoadSign } from "../types/game";

function makeSign(
  id: string,
  type: RoadSign["type"],
  x: number,
  z: number,
  speedLimit?: number,
): RoadSign {
  return {
    id,
    type,
    position: [x, 0, z],
    speedLimit,
    triggered: false,
    active: false,
  };
}

// ─── City 1: Easy ─────────────────────────────────────────────────────────────
// 8 signs, 2 traffic cars, 5 max violations
export const CITY1_SIGNS: RoadSign[] = [
  makeSign("c1-stop-1", "stop", 9.2, 80),
  makeSign("c1-speed-40", "speed_limit", -9.2, 60, 40),
  makeSign("c1-turn-l-1", "turn_left", 9.2, 20),
  makeSign("c1-speed-20", "speed_limit", -9.2, -40, 20),
  makeSign("c1-stop-2", "stop", 9.2, -80),
  makeSign("c1-turn-r-1", "turn_right", -9.2, -120),
  makeSign("c1-speed-40b", "speed_limit", 9.2, 160, 40),
  makeSign("c1-turn-l-2", "turn_left", -9.2, 200),
];

// ─── City 2: Medium ───────────────────────────────────────────────────────────
// 12 signs, 4 traffic cars, 4 max violations
export const CITY2_SIGNS: RoadSign[] = [
  // North stretch (N-S road, positive Z)
  makeSign("c2-stop-1", "stop", 9.2, 50),
  makeSign("c2-speed-50a", "speed_limit", -9.2, 70, 50),
  makeSign("c2-turn-l-1", "turn_left", 9.2, 30),
  makeSign("c2-speed-30a", "speed_limit", 9.2, 100, 30),
  makeSign("c2-stop-2", "stop", -9.2, 130),
  makeSign("c2-turn-r-1", "turn_right", 9.2, 170),

  // South stretch (N-S road, negative Z)
  makeSign("c2-speed-50b", "speed_limit", -9.2, -30, 50),
  makeSign("c2-turn-l-2", "turn_left", 9.2, -60),
  makeSign("c2-stop-3", "stop", -9.2, -90),
  makeSign("c2-speed-30b", "speed_limit", 9.2, -130, 30),

  // E-W road arms
  makeSign("c2-turn-r-2", "turn_right", -60, 9.2),
  makeSign("c2-stop-4", "stop", 80, -9.2),
];

// ─── City 3: Hard ─────────────────────────────────────────────────────────────
// 20 signs, 6 traffic cars, 3 max violations
export const CITY3_SIGNS: RoadSign[] = [
  // North stretch
  makeSign("c3-speed-40a", "speed_limit", -9.2, 20, 40),
  makeSign("c3-turn-l-1", "turn_left", 9.2, 40),
  makeSign("c3-stop-1", "stop", -9.2, 65),
  makeSign("c3-speed-20a", "speed_limit", 9.2, 90, 20),
  makeSign("c3-turn-r-1", "turn_right", -9.2, 115),
  makeSign("c3-stop-2", "stop", 9.2, 145),
  makeSign("c3-speed-40b", "speed_limit", -9.2, 175, 40),
  makeSign("c3-turn-l-2", "turn_left", 9.2, 200),

  // South stretch
  makeSign("c3-speed-40c", "speed_limit", 9.2, -20, 40),
  makeSign("c3-stop-3", "stop", -9.2, -45),
  makeSign("c3-turn-r-2", "turn_right", 9.2, -70),
  makeSign("c3-speed-20b", "speed_limit", -9.2, -95, 20),
  makeSign("c3-stop-4", "stop", 9.2, -125),
  makeSign("c3-turn-l-3", "turn_left", -9.2, -155),

  // E-W road — east arm
  makeSign("c3-speed-40d", "speed_limit", 50, 9.2, 40),
  makeSign("c3-turn-l-4", "turn_left", 80, -9.2),
  makeSign("c3-stop-5", "stop", 110, 9.2),

  // E-W road — west arm
  makeSign("c3-speed-20c", "speed_limit", -50, -9.2, 20),
  makeSign("c3-turn-r-3", "turn_right", -85, 9.2),
  makeSign("c3-stop-6", "stop", -120, -9.2),
];

// ─── City config ───────────────────────────────────────────────────────────────
export interface CityConfig {
  id: 1 | 2 | 3;
  name: string;
  subtitle: string;
  difficulty: "Easy" | "Medium" | "Hard";
  /** OKLCH color string for difficulty badge */
  difficultyColor: string;
  signs: RoadSign[];
  trafficCount: number;
  maxViolations: number;
  /** Score needed on this city to unlock the NEXT city (0 = final / no unlock) */
  unlockThreshold: number;
  description: string[];
  missions: Mission[];
}

export const CITY_CONFIGS: CityConfig[] = [
  {
    id: 1,
    name: "Quiet Town",
    subtitle: "City 1",
    difficulty: "Easy",
    difficultyColor: "oklch(0.72 0.18 145)",
    signs: CITY1_SIGNS,
    trafficCount: 2,
    maxViolations: 5,
    unlockThreshold: 200,
    description: ["Straight roads", "Few signs", "Low traffic"],
    missions: [
      {
        id: "m1",
        title: "Clean Driver",
        description: "Drive to the first checkpoint without violations",
        type: "distance",
        target: 70,
        timeLimit: 90,
        endpoint: 100,
      },
      {
        id: "m2",
        title: "Sign Master",
        description: "Follow all signs and reach the second checkpoint",
        type: "signs",
        target: 3,
        timeLimit: 120,
        endpoint: 200,
      },
      {
        id: "m3",
        title: "Speed Run",
        description: "Reach the finish line before time runs out",
        type: "time",
        target: 260,
        timeLimit: 150,
        endpoint: 290,
      },
    ],
  },
  {
    id: 2,
    name: "Midtown Rush",
    subtitle: "City 2",
    difficulty: "Medium",
    difficultyColor: "oklch(0.78 0.20 70)",
    signs: CITY2_SIGNS,
    trafficCount: 4,
    maxViolations: 4,
    unlockThreshold: 350,
    description: [
      "More intersections",
      "Mixed speed limits",
      "Moderate traffic",
    ],
    missions: [
      {
        id: "m1",
        title: "Clean Driver",
        description: "Reach the first checkpoint without breaking rules",
        type: "distance",
        target: 70,
        timeLimit: 75,
        endpoint: 100,
      },
      {
        id: "m2",
        title: "Sign Master",
        description: "Follow the signs and reach the second checkpoint",
        type: "signs",
        target: 4,
        timeLimit: 100,
        endpoint: 200,
      },
      {
        id: "m3",
        title: "Speed Run",
        description: "Reach the finish line before time runs out",
        type: "time",
        target: 260,
        timeLimit: 130,
        endpoint: 290,
      },
    ],
  },
  {
    id: 3,
    name: "Downtown Grid",
    subtitle: "City 3",
    difficulty: "Hard",
    difficultyColor: "oklch(0.68 0.22 25)",
    signs: CITY3_SIGNS,
    trafficCount: 6,
    maxViolations: 3,
    unlockThreshold: 0,
    description: ["Complex road layout", "Many signs", "Heavy traffic"],
    missions: [
      {
        id: "m1",
        title: "Clean Driver",
        description: "Reach the first checkpoint with perfect driving",
        type: "distance",
        target: 70,
        timeLimit: 60,
        endpoint: 100,
      },
      {
        id: "m2",
        title: "Sign Master",
        description: "Navigate the signs to the second checkpoint",
        type: "signs",
        target: 5,
        timeLimit: 85,
        endpoint: 200,
      },
      {
        id: "m3",
        title: "Speed Run",
        description: "Race to the finish line in time",
        type: "time",
        target: 260,
        timeLimit: 110,
        endpoint: 290,
      },
    ],
  },
];
