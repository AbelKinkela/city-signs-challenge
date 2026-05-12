import { create } from "zustand";
import type {
  CarState,
  ComboState,
  GameConfig,
  GamePhase,
  KeyboardState,
  LevelCompletionData,
  MissionPhase,
  MissionProgress,
  MissionResult,
  RoadSign,
  ScoreState,
  SignEvent,
  SignType,
  StarRating,
} from "../types/game";

export const GAME_CONFIG: GameConfig = {
  roadHalfWidth: 10,
  roadLength: 500,
  spawnPosition: [0, 0.5, 0],
  maxSpeed: 50,
  engineForce: 18,
  brakeForce: 30,
  maxSteerAngle: 0.45,
  lateralFriction: 0.6,
};

const DEFAULT_CAR_STATE: CarState = {
  position: [0, 0.5, 0],
  velocity: [0, 0, 0],
  speed: 0,
  steerAngle: 0,
  heading: 0,
};

const DEFAULT_KEYS: KeyboardState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  brake: false,
};

const DEFAULT_COMBO: ComboState = { count: 0, multiplier: 1 };

// ─── Sign Definitions ────────────────────────────────────────────────────────
function makeSign(
  id: string,
  type: SignType,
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

export const INITIAL_SIGNS: RoadSign[] = [
  makeSign("stop-1", "stop", 9.2, 80, undefined),
  makeSign("speed-40", "speed_limit", -9.2, 60, 40),
  makeSign("turn-l-1", "turn_left", 9.2, 20, undefined),
  makeSign("speed-20", "speed_limit", -9.2, -40, 20),
  makeSign("stop-2", "stop", 9.2, -80, undefined),
  makeSign("turn-r-1", "turn_right", -9.2, -120, undefined),
  makeSign("speed-40b", "speed_limit", 9.2, 160, 40),
  makeSign("turn-l-2", "turn_left", -9.2, 200, undefined),
];

const INITIAL_SCORE: ScoreState = { total: 0, events: [] };

/** Max violations before level fail */
export const MAX_VIOLATIONS = 5;

/** Trigger distance: car must be within N meters of the sign (XZ plane) */
export const SIGN_TRIGGER_DIST = 14;
export const SIGN_EVALUATE_DIST = 6;

/** Compute combo multiplier from streak count */
function comboMultiplier(count: number): number {
  if (count >= 5) return 2.0;
  if (count >= 3) return 1.5;
  return 1.0;
}

/**
 * Check whether the car is on the road.
 * N-S road: |X| ≤ 7.5 (15m wide, centered at X=0)
 * E-W road: |Z| ≤ 7.5 (15m wide, centered at Z=0)
 * Intersection: both roads overlap at origin ±7.5 on both axes
 */
export function isOnRoad(carX: number, carZ: number): boolean {
  const onNS = Math.abs(carX) <= 7.5;
  const onEW = Math.abs(carZ) <= 7.5;
  return onNS || onEW;
}

// ─── Stage 8: Star Rating Computation ────────────────────────────────────────

/**
 * Compute a 1–3 star rating from four weighted factors:
 *   score × 0.4 + time × 0.2 + violations × 0.2 + missionRate × 0.2
 */
export function computeStarRating(
  totalScore: number,
  timeElapsed: number,
  violationCount: number,
  missionResults: MissionResult[],
  cityConfig: { maxViolations: number; unlockScore: number },
): StarRating {
  const scoreMax = Math.max(cityConfig.unlockScore, 200);
  const timeCap = 300;

  const scoreFactor = Math.min(Math.max(totalScore / scoreMax, 0), 1);
  const timeFactor = Math.min(Math.max(1 - timeElapsed / timeCap, 0), 1);
  const violFactor = Math.min(
    Math.max(1 - violationCount / cityConfig.maxViolations, 0),
    1,
  );
  const missionRate =
    missionResults.length > 0
      ? missionResults.filter((r) => r.passed).length / missionResults.length
      : 1;

  const weighted =
    scoreFactor * 0.4 + timeFactor * 0.2 + violFactor * 0.2 + missionRate * 0.2;

  if (weighted >= 0.75) return 3;
  if (weighted >= 0.45) return 2;
  return 1;
}

// ─── Store Interface ──────────────────────────────────────────────────────────

interface GameStore {
  carState: CarState;
  gameConfig: GameConfig;
  keys: KeyboardState;
  signs: RoadSign[];
  score: ScoreState;
  activeSignId: string | null;
  combo: ComboState;
  violationCount: number;
  gamePhase: GamePhase;
  /** True when the player car is off the road */
  offRoad: boolean;
  /** Incremented on reset so GameScene can remount physics */
  resetKey: number;
  /** Max violations for current city level */
  maxViolations: number;
  /** Active city ID (1, 2, or 3) */
  activeCityId: number;

  // ── Sequential Mission System ──────────────────────────────────────────────
  /** All missions for the current city */
  missions: MissionProgress[];
  /** Index of the currently active mission (0, 1, 2) */
  currentMissionIndex: number;
  /** Current sequential phase of the active mission */
  missionPhase: MissionPhase;
  /** 3-2-1 countdown value */
  missionCountdown: number;
  /** Accumulated results from completed missions */
  missionResults: MissionResult[];
  /** Score at start of current mission (to compute per-mission score) */
  missionStartScore: number;
  /** Violations at start of current mission */
  missionStartViolations: number;
  /** Timer seconds at start of current mission */
  missionStartSeconds: number;
  /** Seconds elapsed within the current mission */
  missionElapsedSeconds: number;

  // ── Game timers ──────────────────────────────────────────────────────────
  /** Whether the game is currently paused */
  isPaused: boolean;
  /** Total seconds elapsed since the level started */
  elapsedSeconds: number;
  /** Total metres driven in the current level */
  distanceDriven: number;
  /** Number of signs correctly followed this level */
  signsFollowed: number;
  /** Total number of signs in the current level */
  totalSigns: number;

  // ── Existing actions ───────────────────────────────────────────────────────
  updateCarState: (partial: Partial<CarState>) => void;
  updateKeys: (keys: KeyboardState) => void;
  resetGame: () => void;
  startCity: (cityId: number, signs: RoadSign[], maxViolations: number) => void;
  evaluateSigns: (
    carX: number,
    carZ: number,
    carSpeed: number,
    carHeading: number,
  ) => void;
  triggerCollisionPenalty: () => void;
  triggerOffRoadPenalty: () => void;

  // ── Sequential mission actions ────────────────────────────────────────────
  setMissions: (missions: MissionProgress[]) => void;
  /** Start a specific mission by index — shows start overlay + countdown */
  beginMission: (index: number) => void;
  /** Called when countdown reaches 0 — transitions to playing */
  startMissionPlay: () => void;
  /** Called when mission ends (finish line or timer) */
  endCurrentMission: (passed: boolean) => void;
  /** Called after summary overlay — advances to next mission or completion */
  advanceMission: () => void;
  /** Tick 1 second — only advances during missionPhase==='playing' */
  tickTimer: () => void;
  addDistance: (metres: number) => void;
  togglePause: () => void;
  buildCompletionData: (cityConfig: {
    maxViolations: number;
    unlockScore: number;
  }) => LevelCompletionData;

  // Legacy compat (unused but kept to avoid breaking SpeedHUD)
  updateMissionProgress: (missionId: string, current: number) => void;
  completeMission: (missionId: string, score: number) => void;
  failMission: (missionId: string) => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  carState: { ...DEFAULT_CAR_STATE },
  gameConfig: GAME_CONFIG,
  keys: { ...DEFAULT_KEYS },
  signs: INITIAL_SIGNS.map((s) => ({ ...s })),
  score: { ...INITIAL_SCORE },
  activeSignId: null,
  combo: { ...DEFAULT_COMBO },
  violationCount: 0,
  gamePhase: "playing",
  offRoad: false,
  resetKey: 0,
  maxViolations: MAX_VIOLATIONS,
  activeCityId: 1,

  // Sequential mission defaults
  missions: [],
  currentMissionIndex: 0,
  missionPhase: "starting",
  missionCountdown: 3,
  missionResults: [],
  missionStartScore: 0,
  missionStartViolations: 0,
  missionStartSeconds: 0,
  missionElapsedSeconds: 0,

  isPaused: false,
  elapsedSeconds: 0,
  distanceDriven: 0,
  signsFollowed: 0,
  totalSigns: INITIAL_SIGNS.length,

  // ── Existing actions ───────────────────────────────────────────────────────

  updateCarState: (partial) =>
    set((state) => ({ carState: { ...state.carState, ...partial } })),

  updateKeys: (keys) => set({ keys }),

  startCity: (cityId, signs, maxViolations) =>
    set((state) => ({
      carState: { ...DEFAULT_CAR_STATE },
      signs: signs.map((s) => ({ ...s })),
      score: { ...INITIAL_SCORE },
      activeSignId: null,
      combo: { ...DEFAULT_COMBO },
      violationCount: 0,
      gamePhase: "playing",
      offRoad: false,
      resetKey: state.resetKey + 1,
      maxViolations,
      activeCityId: cityId,
      missions: [],
      missionResults: [],
      currentMissionIndex: 0,
      missionPhase: "starting",
      missionCountdown: 3,
      missionStartScore: 0,
      missionStartViolations: 0,
      missionStartSeconds: 0,
      missionElapsedSeconds: 0,
      isPaused: false,
      elapsedSeconds: 0,
      distanceDriven: 0,
      signsFollowed: 0,
      totalSigns: signs.length,
    })),

  resetGame: () =>
    set((state) => ({
      carState: { ...DEFAULT_CAR_STATE },
      signs: state.signs.map((s) => ({
        ...s,
        triggered: false,
        active: false,
        headingOnActivate: undefined,
      })),
      score: { ...INITIAL_SCORE },
      activeSignId: null,
      combo: { ...DEFAULT_COMBO },
      violationCount: 0,
      gamePhase: "playing",
      offRoad: false,
      resetKey: state.resetKey + 1,
      missionResults: [],
      currentMissionIndex: 0,
      missionPhase: "starting",
      missionCountdown: 3,
      missionStartScore: 0,
      missionStartViolations: 0,
      missionStartSeconds: 0,
      missionElapsedSeconds: 0,
      missions: state.missions.map((m) => ({
        ...m,
        current: 0,
        completed: false,
        failed: false,
        score: 0,
      })),
      isPaused: false,
      elapsedSeconds: 0,
      distanceDriven: 0,
      signsFollowed: 0,
    })),

  triggerOffRoadPenalty: () => {
    const { score, violationCount, gamePhase, maxViolations, missionPhase } =
      get();
    if (gamePhase !== "playing" || missionPhase !== "playing") return;

    const newEvent: SignEvent = {
      signId: "offroad",
      type: "stop",
      outcome: "violate",
      points: -15,
      message: "🚧 Off Road! -15",
      timestamp: Date.now(),
    };

    const newViolations = violationCount + 1;
    const newPhase: GamePhase =
      newViolations >= maxViolations ? "failed" : "playing";

    set({
      score: {
        total: score.total - 15,
        events: [newEvent, ...score.events].slice(0, 8),
      },
      combo: { count: 0, multiplier: 1 },
      violationCount: newViolations,
      gamePhase: newPhase,
    });
  },

  triggerCollisionPenalty: () => {
    const {
      score,
      combo,
      violationCount,
      gamePhase,
      maxViolations,
      missionPhase,
    } = get();
    if (gamePhase !== "playing" || missionPhase !== "playing") return;

    const newEvent: SignEvent = {
      signId: "collision",
      type: "stop",
      outcome: "violate",
      points: -50,
      message: "💥 Collision! -50",
      timestamp: Date.now(),
    };

    const newViolations = violationCount + 1;
    const newPhase: GamePhase =
      newViolations >= maxViolations ? "failed" : "playing";

    set({
      score: {
        total: score.total - 50,
        events: [newEvent, ...score.events].slice(0, 8),
      },
      combo: { count: 0, multiplier: 1 },
      violationCount: newViolations,
      gamePhase: newPhase,
    });

    void combo;
  },

  evaluateSigns: (carX, carZ, carSpeed, carHeading) => {
    const {
      signs,
      score,
      combo,
      violationCount,
      gamePhase,
      maxViolations,
      missionPhase,
    } = get();
    // Only evaluate signs while actively playing a mission
    if (gamePhase !== "playing" || missionPhase !== "playing") return;

    const onRoad = isOnRoad(carX, carZ);

    if (!onRoad) {
      if (get().activeSignId !== null || !get().offRoad) {
        set({ activeSignId: null, offRoad: true });
      }
      return;
    }

    let newActiveSignId: string | null = null;
    let scoreChange = 0;
    let comboCount = combo.count;
    let violations = violationCount;
    const newEvents: SignEvent[] = [];
    let newSignsFollowed = get().signsFollowed;

    const updatedSigns = signs.map((sign) => {
      if (sign.triggered) return sign;

      const dx = sign.position[0] - carX;
      const dz = sign.position[2] - carZ;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < SIGN_TRIGGER_DIST && !sign.active) {
        return { ...sign, active: true, headingOnActivate: carHeading };
      }

      if (dist < SIGN_EVALUATE_DIST && sign.active) {
        let outcome: "comply" | "violate" = "comply";
        let basePoints = 0;
        let message = "";
        const speedKmh = carSpeed * 3.6;

        if (sign.type === "stop") {
          if (speedKmh < 2) {
            outcome = "comply";
            basePoints = 50;
            message = "✓ Stopped correctly!";
          } else {
            outcome = "violate";
            basePoints = -30;
            message = "✗ Ran the stop sign!";
          }
        } else if (
          sign.type === "speed_limit" &&
          sign.speedLimit !== undefined
        ) {
          const roundedKmh = Math.round(speedKmh);
          if (speedKmh <= sign.speedLimit + 3) {
            outcome = "comply";
            basePoints = 20;
            message = `✓ Speed OK (${roundedKmh} km/h)!`;
          } else {
            outcome = "violate";
            basePoints = -20;
            message = `✗ Too fast! ${roundedKmh}/${sign.speedLimit} km/h`;
          }
        } else if (sign.type === "turn_left" || sign.type === "turn_right") {
          const entryHeading = sign.headingOnActivate ?? carHeading;
          let delta = carHeading - entryHeading;
          while (delta > Math.PI) delta -= 2 * Math.PI;
          while (delta < -Math.PI) delta += 2 * Math.PI;
          if (Math.abs(delta) >= Math.PI / 4) {
            outcome = "comply";
            basePoints = 30;
            message = "✓ Turned correctly!";
          } else {
            outcome = "violate";
            basePoints = -20;
            message = "✗ Missed the turn!";
          }
        }

        let finalPoints = basePoints;
        if (outcome === "comply") {
          comboCount += 1;
          newSignsFollowed += 1;
          const mult = comboMultiplier(comboCount);
          finalPoints = Math.round(basePoints * mult);
          if (mult > 1) {
            message += ` ×${mult} COMBO! (+${finalPoints})`;
          } else {
            message += ` +${finalPoints}`;
          }
        } else {
          comboCount = 0;
          violations += 1;
          message += ` ${finalPoints}`;
        }

        scoreChange += finalPoints;
        newEvents.push({
          signId: sign.id,
          type: sign.type,
          outcome,
          points: finalPoints,
          message,
          timestamp: Date.now(),
        });

        return {
          ...sign,
          triggered: true,
          active: false,
          headingOnActivate: undefined,
        };
      }

      if (dist < SIGN_TRIGGER_DIST) {
        newActiveSignId = sign.id;
      }

      return sign;
    });

    for (const s of updatedSigns) {
      if (s.active && !s.triggered) {
        newActiveSignId = s.id;
        break;
      }
    }

    const newPhase: GamePhase =
      violations >= maxViolations ? "failed" : gamePhase;

    const newCombo: ComboState = {
      count: comboCount,
      multiplier: comboMultiplier(comboCount),
    };

    const newTotal = score.total + scoreChange;

    if (newEvents.length > 0 || newActiveSignId !== get().activeSignId) {
      set({
        signs: updatedSigns,
        activeSignId: newActiveSignId,
        offRoad: false,
        score: {
          total: newTotal,
          events: [...newEvents, ...score.events].slice(0, 8),
        },
        combo: newCombo,
        violationCount: violations,
        gamePhase: newPhase,
        signsFollowed: newSignsFollowed,
      });
    } else if (updatedSigns.some((s, i) => s.active !== signs[i]?.active)) {
      set({
        signs: updatedSigns,
        activeSignId: newActiveSignId,
        offRoad: false,
      });
    } else if (get().offRoad) {
      set({ offRoad: false });
    }
  },

  // ── Sequential mission actions ────────────────────────────────────────────

  setMissions: (missions) =>
    set({
      missions,
      currentMissionIndex: 0,
      missionPhase: "starting",
      missionCountdown: 3,
      missionResults: [],
      missionStartScore: 0,
      missionStartViolations: 0,
      missionStartSeconds: 0,
      missionElapsedSeconds: 0,
    }),

  beginMission: (index) => {
    const { score, violationCount, elapsedSeconds } = get();
    set({
      currentMissionIndex: index,
      missionPhase: "countdown",
      missionCountdown: 3,
      missionStartScore: score.total,
      missionStartViolations: violationCount,
      missionStartSeconds: elapsedSeconds,
      missionElapsedSeconds: 0,
    });
  },

  startMissionPlay: () => {
    set({ missionPhase: "playing" });
  },

  endCurrentMission: (passed) => {
    const {
      currentMissionIndex,
      missions,
      score,
      violationCount,
      elapsedSeconds,
      missionStartScore,
      missionStartViolations,
      missionStartSeconds,
    } = get();

    const mission = missions[currentMissionIndex];
    if (!mission) return;

    const missionScore = Math.max(score.total - missionStartScore, 0);
    const missionViolations = violationCount - missionStartViolations;
    const timeTaken = elapsedSeconds - missionStartSeconds;

    const result: MissionResult = {
      missionId: mission.id,
      title: mission.title,
      description: mission.description,
      passed,
      score: passed ? missionScore : 0,
      violations: missionViolations,
      timeTaken,
    };

    const updatedMissions = missions.map((m, i) =>
      i === currentMissionIndex
        ? {
            ...m,
            completed: passed,
            failed: !passed,
            score: passed ? missionScore : 0,
          }
        : m,
    );

    set((state) => ({
      missions: updatedMissions,
      missionResults: [...state.missionResults, result],
      missionPhase: "summary",
    }));
  },

  advanceMission: () => {
    const { currentMissionIndex, missions } = get();
    const nextIndex = currentMissionIndex + 1;

    if (nextIndex >= missions.length) {
      // All missions done — trigger game completion
      set({ missionPhase: "complete", gamePhase: "completed" });
    } else {
      // Start the next mission
      const { score, violationCount, elapsedSeconds } = get();
      set({
        currentMissionIndex: nextIndex,
        missionPhase: "countdown",
        missionCountdown: 3,
        missionStartScore: score.total,
        missionStartViolations: violationCount,
        missionStartSeconds: elapsedSeconds,
        missionElapsedSeconds: 0,
      });
    }
  },

  tickTimer: () => {
    const { gamePhase, isPaused, missionPhase } = get();
    if (gamePhase !== "playing" || isPaused) return;

    let timedOut = false;
    let timedOutMissionExists = false;

    set((state) => {
      const newElapsed = state.elapsedSeconds + 1;
      let newMissionElapsed = state.missionElapsedSeconds;

      if (missionPhase === "playing") {
        newMissionElapsed = state.missionElapsedSeconds + 1;

        // Check timer expiry using the freshly-computed value, not a follow-up get()
        const currentMission = state.missions[state.currentMissionIndex];
        if (currentMission && newMissionElapsed >= currentMission.timeLimit) {
          timedOut = true;
          timedOutMissionExists = true;
        }
      }

      return {
        elapsedSeconds: newElapsed,
        missionElapsedSeconds: newMissionElapsed,
      };
    });

    // Trigger mission failure outside the set() updater (pure state fn, no side-effects)
    if (timedOut && timedOutMissionExists) {
      get().endCurrentMission(false);
    }
  },

  addDistance: (metres) =>
    set((state) => ({ distanceDriven: state.distanceDriven + metres })),

  togglePause: () => {
    const { gamePhase, missionPhase } = get();
    if (missionPhase === "playing" && gamePhase === "playing") {
      set({ gamePhase: "paused", isPaused: true });
    } else if (gamePhase === "paused") {
      set({ gamePhase: "playing", isPaused: false });
    }
  },

  buildCompletionData: (cityConfig) => {
    const {
      activeCityId,
      score,
      elapsedSeconds,
      violationCount,
      missionResults,
    } = get();

    const starRating: StarRating = computeStarRating(
      score.total,
      elapsedSeconds,
      violationCount,
      missionResults,
      cityConfig,
    );

    return {
      cityId: activeCityId,
      totalScore: score.total,
      timeElapsed: elapsedSeconds,
      violationCount,
      missionResults,
      starRating,
    };
  },

  // ── Legacy compat ─────────────────────────────────────────────────────────

  updateMissionProgress: (missionId, current) =>
    set((state) => ({
      missions: state.missions.map((m) =>
        m.id === missionId ? { ...m, current } : m,
      ),
    })),

  completeMission: (missionId, score) =>
    set((state) => ({
      missions: state.missions.map((m) =>
        m.id === missionId
          ? { ...m, completed: true, failed: false, score }
          : m,
      ),
    })),

  failMission: (missionId) =>
    set((state) => ({
      missions: state.missions.map((m) =>
        m.id === missionId ? { ...m, failed: true, score: 0 } : m,
      ),
    })),
}));
