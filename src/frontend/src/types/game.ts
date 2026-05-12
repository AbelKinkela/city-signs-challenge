import type { Triplet } from "@react-three/cannon";

/** Current kinematic state of the player car */
export interface CarState {
  /** World-space position [x, y, z] */
  position: Triplet;
  /** World-space velocity [vx, vy, vz] */
  velocity: Triplet;
  /** Speed magnitude in m/s */
  speed: number;
  /** Current steering angle in radians (negative = left) */
  steerAngle: number;
  /** Car's Y-axis rotation in radians */
  heading: number;
}

/** Static configuration for the game world */
export interface GameConfig {
  /** Half-width of the drivable road surface in meters */
  roadHalfWidth: number;
  /** Total road length in meters */
  roadLength: number;
  /** World-space spawn position for the car */
  spawnPosition: Triplet;
  /** Max speed in m/s (~180 km/h) */
  maxSpeed: number;
  /** Engine force applied per frame */
  engineForce: number;
  /** Braking force magnitude */
  brakeForce: number;
  /** Maximum steering angle in radians */
  maxSteerAngle: number;
  /** Lateral friction coefficient for sliding on curbs */
  lateralFriction: number;
}

/** Keyboard input snapshot */
export interface KeyboardState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
}

// ─── Stage 3: Road Signs ─────────────────────────────────────────────────────

export type SignType = "stop" | "speed_limit" | "turn_left" | "turn_right";

export interface RoadSign {
  id: string;
  type: SignType;
  /** World-space position of the sign post */
  position: Triplet;
  /** Speed limit value — only used when type === "speed_limit" */
  speedLimit?: number;
  /** True once the player has complied with or violated this sign */
  triggered: boolean;
  /** True once the car is within trigger distance */
  active: boolean;
  /** Heading (radians) captured when the sign first became active — used for turn sign evaluation */
  headingOnActivate?: number;
}

export interface SignEvent {
  signId: string;
  type: SignType;
  outcome: "comply" | "violate";
  points: number;
  message: string;
  timestamp: number;
}

export interface ScoreState {
  total: number;
  events: SignEvent[];
}

// ─── Stage 4: Scoring & Penalties ────────────────────────────────────────────

/** Consecutive correct actions chain */
export interface ComboState {
  /** Number of consecutive correct actions */
  count: number;
  /** Score multiplier (1× base, 1.5× at 3+, 2× at 5+) */
  multiplier: number;
}

export type GamePhase =
  | "playing" // normal play
  | "failed" // too many violations
  | "completed" // all missions done
  | "paused"; // game is paused

export interface SpeedingEvent {
  speedKmh: number;
  limitKmh: number;
  timestamp: number;
}

// ─── Stage 6: City Progression ───────────────────────────────────────────────

export interface CityLevel {
  id: 1 | 2 | 3;
  name: string;
  difficulty: "Easy" | "Medium" | "Hard";
  trafficCount: number;
  signs: RoadSign[];
  speedLimit: number;
  maxViolations: number;
  /** Score needed to unlock the NEXT city (0 = no unlock needed) */
  unlockScore: number;
}

export interface ProgressionState {
  unlockedCities: number[];
  bestScores: Record<number, number>;
  currentCity: number;
}

export type AppScreen = "menu" | "game" | "tutorial";

// ─── Stage 8: Missions & Star Rating ─────────────────────────────────────────

export type MissionType = "distance" | "signs" | "time";

/** Sequential mission phase for the current active mission */
export type MissionPhase =
  | "starting" // mission start overlay showing
  | "countdown" // 3-2-1-GO! countdown
  | "playing" // mission in progress
  | "summary" // per-mission summary showing
  | "complete"; // all missions done, show completion screen

/** Definition of a single mission within a city level */
export interface Mission {
  id: string;
  title: string;
  description: string;
  type: MissionType;
  /** Target value: metres for 'distance', sign count for 'signs', seconds for 'time' */
  target: number;
  /** Time limit in seconds for this mission */
  timeLimit: number;
  /** Z coordinate of this mission's finish line on the road */
  endpoint: number;
}

/** Live progress for a mission during gameplay */
export interface MissionProgress extends Mission {
  /** Current accumulated value toward `target` */
  current: number;
  /** True when target reached and no violations disqualified it */
  completed: boolean;
  /** True when the mission is irrecoverably failed */
  failed: boolean;
  /** Score awarded for this mission (0 if failed) */
  score: number;
}

/** Immutable result stored after a mission resolves */
export interface MissionResult {
  missionId: string;
  title: string;
  passed: boolean;
  score: number;
  description: string;
  /** Violations accumulated during this specific mission */
  violations: number;
  /** Seconds taken for this mission */
  timeTaken: number;
}

/** Star rating: 1–3 */
export type StarRating = 1 | 2 | 3;

/** Full data bundle passed to the completion / results screen */
export interface LevelCompletionData {
  cityId: number;
  totalScore: number;
  timeElapsed: number;
  violationCount: number;
  missionResults: MissionResult[];
  starRating: StarRating;
}
