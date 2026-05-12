import { useEffect, useRef, useState } from "react";
import { CITY_CONFIGS } from "../data/cityLevels";
import { MAX_VIOLATIONS, useGameStore } from "../store/gameStore";
import { useProgressionStore } from "../store/progressionStore";
import type { SignType } from "../types/game";
import AudioManager from "./AudioManager";

// ─── Shared panel style ───────────────────────────────────────────────────────
const panel: React.CSSProperties = {
  background: "rgba(10,14,20,0.88)",
  border: "1px solid rgba(255,255,255,0.10)",
  borderRadius: 10,
  backdropFilter: "blur(14px)",
  padding: "10px 14px",
};

// ─── Sign helpers ─────────────────────────────────────────────────────────────
function signLabel(type: SignType, speedLimit?: number): string {
  switch (type) {
    case "stop":
      return "Stop at next sign";
    case "speed_limit":
      return `Reduce to ${speedLimit ?? "?"} km/h`;
    case "turn_left":
      return "Turn Left ahead";
    case "turn_right":
      return "Turn Right ahead";
  }
}

function signIcon(type: SignType): string {
  switch (type) {
    case "stop":
      return "🛑";
    case "speed_limit":
      return "⚠️";
    case "turn_left":
      return "↰";
    case "turn_right":
      return "↱";
  }
}

// ─── Format seconds as MM:SS ──────────────────────────────────────────────────
function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ─── Toast notification ───────────────────────────────────────────────────────
function EventToast({
  message,
  outcome,
}: { message: string; outcome: "comply" | "violate" }) {
  return (
    <div
      style={{
        ...panel,
        padding: "8px 16px",
        borderColor:
          outcome === "comply"
            ? "oklch(0.65 0.18 145 / 0.6)"
            : "oklch(0.60 0.22 25 / 0.6)",
        color:
          outcome === "comply" ? "oklch(0.82 0.18 145)" : "oklch(0.78 0.22 25)",
        fontSize: 13,
        fontWeight: 600,
        animation: "toastIn 0.25s ease",
      }}
    >
      {message}
    </div>
  );
}

// ─── Violation dots ───────────────────────────────────────────────────────────
function ViolationDots({ count, max }: { count: number; max: number }) {
  const dots = Array.from({ length: max }, (_, i) => ({
    slot: i,
    filled: i < count,
  }));
  return (
    <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
      {dots.map(({ slot, filled }) => (
        <div
          key={`violation-slot-${slot}`}
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            transition: "all 0.3s ease",
            background: filled
              ? `oklch(${(0.65 + (slot / max) * 0.1).toFixed(2)} 0.22 25)`
              : "rgba(255,255,255,0.12)",
            boxShadow: filled ? "0 0 6px oklch(0.65 0.22 25 / 0.7)" : "none",
          }}
        />
      ))}
    </div>
  );
}

// ─── Combo badge ──────────────────────────────────────────────────────────────
function ComboBadge({
  count,
  multiplier,
}: { count: number; multiplier: number }) {
  if (count < 2) return null;
  const isHot = count >= 5;
  const isWarm = count >= 3;
  const accent = isHot
    ? "oklch(0.78 0.22 55)"
    : isWarm
      ? "oklch(0.78 0.20 75)"
      : "oklch(0.70 0.18 168)";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        background: "rgba(255,200,80,0.10)",
        border: `1px solid ${accent}`,
        borderRadius: 8,
        padding: "4px 10px",
        animation: "comboIn 0.3s ease",
      }}
    >
      <span style={{ fontSize: 14 }}>{isHot ? "🔥" : "⚡"}</span>
      <span
        style={{
          fontSize: 13,
          fontWeight: 800,
          color: accent,
          letterSpacing: "0.04em",
        }}
      >
        {count}× COMBO
      </span>
      {multiplier > 1 && (
        <span
          style={{ fontSize: 10, fontWeight: 700, color: accent, opacity: 0.8 }}
        >
          ×{multiplier}
        </span>
      )}
    </div>
  );
}

// ─── Mission timer bar (top of screen) ───────────────────────────────────────
function MissionTimerBar({
  missionIndex,
  totalMissions,
  missionTitle,
  timeLimit,
  elapsed,
  finishDistance,
}: {
  missionIndex: number;
  totalMissions: number;
  missionTitle: string;
  timeLimit: number;
  elapsed: number;
  finishDistance: number;
}) {
  const remaining = Math.max(timeLimit - elapsed, 0);
  const pct = Math.max(1 - elapsed / timeLimit, 0);
  const isUrgent = remaining < 20;
  const isWarn = remaining < 45;

  const barColor = isUrgent
    ? "oklch(0.68 0.22 25)"
    : isWarn
      ? "oklch(0.78 0.20 70)"
      : "oklch(0.70 0.20 168)";

  const distText =
    finishDistance > 0
      ? `FINISH: ${Math.round(finishDistance)}m ahead`
      : "FINISH: Arrived!";

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 15,
        minWidth: 360,
        maxWidth: 480,
      }}
      data-ocid="mission-timer-bar"
    >
      <div
        style={{
          ...panel,
          borderRadius: "0 0 12px 12px",
          borderTop: "none",
          padding: "8px 18px 10px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {/* Top row: mission label + time */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "oklch(0.55 0.10 168)",
                background: "oklch(0.70 0.20 168 / 0.12)",
                border: "1px solid oklch(0.70 0.20 168 / 0.25)",
                borderRadius: 5,
                padding: "1px 7px",
              }}
            >
              M{missionIndex + 1}/{totalMissions}
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: "oklch(0.88 0.04 250)",
              }}
            >
              {missionTitle}
            </span>
          </div>

          {/* Countdown */}
          <span
            style={{
              fontSize: 20,
              fontWeight: 900,
              fontFamily: "monospace",
              color: isUrgent
                ? "oklch(0.68 0.22 25)"
                : isWarn
                  ? "oklch(0.78 0.20 70)"
                  : "oklch(0.82 0.04 250)",
              animation: isUrgent
                ? "urgentPulse 0.6s ease-in-out infinite"
                : "none",
              letterSpacing: "0.04em",
            }}
            data-ocid="mission-countdown"
          >
            {formatTime(remaining)}
          </span>
        </div>

        {/* Timer bar */}
        <div
          style={{
            height: 4,
            background: "rgba(255,255,255,0.08)",
            borderRadius: 2,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${pct * 100}%`,
              background: barColor,
              borderRadius: 2,
              transition: "width 0.9s linear, background 0.5s",
            }}
          />
        </div>

        {/* Finish distance */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11,
            fontWeight: 700,
            color:
              finishDistance <= 20
                ? "oklch(0.75 0.22 145)"
                : "oklch(0.55 0.06 250)",
          }}
          data-ocid="finish-distance"
        >
          <span style={{ fontSize: 14 }}>🏁</span>
          <span>{distText}</span>
          {finishDistance > 0 && (
            <div
              style={{
                flex: 1,
                height: 2,
                background: "rgba(255,255,255,0.06)",
                borderRadius: 1,
                overflow: "hidden",
                marginLeft: 4,
              }}
            >
              <div
                style={{
                  height: "100%",
                  // Bar fills as you approach finish: 300m max range shown
                  width: `${Math.max(0, (1 - finishDistance / 300) * 100)}%`,
                  background: "oklch(0.72 0.18 145)",
                  transition: "width 0.5s ease",
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Pause overlay ────────────────────────────────────────────────────────────
function PauseOverlay({
  onResume,
  onRestart,
  onMenu,
}: {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(0,0,0,0.72)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 200,
      }}
      data-ocid="pause-overlay"
    >
      <div
        style={{
          ...panel,
          textAlign: "center",
          padding: "40px 52px",
          border: "1px solid rgba(255,255,255,0.14)",
          maxWidth: 320,
          animation: "failIn 0.28s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      >
        <div style={{ fontSize: 38, marginBottom: 8 }}>⏸</div>
        <div
          style={{
            fontSize: 30,
            fontWeight: 900,
            color: "oklch(0.88 0.05 250)",
            letterSpacing: "0.08em",
            marginBottom: 28,
          }}
        >
          PAUSED
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            type="button"
            onClick={onResume}
            style={{
              background: "oklch(0.70 0.20 168)",
              color: "#000",
              border: "none",
              borderRadius: 8,
              padding: "13px 28px",
              fontSize: 15,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.04em",
            }}
            data-ocid="pause-resume-btn"
          >
            ▶ Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            style={{
              background: "rgba(255,255,255,0.07)",
              color: "oklch(0.75 0 0)",
              border: "1px solid rgba(255,255,255,0.13)",
              borderRadius: 8,
              padding: "12px 28px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.04em",
            }}
            data-ocid="pause-restart-btn"
          >
            ↺ Restart Level
          </button>
          <button
            type="button"
            onClick={onMenu}
            style={{
              background: "rgba(255,255,255,0.04)",
              color: "oklch(0.55 0 0)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 8,
              padding: "12px 28px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.04em",
            }}
            data-ocid="pause-menu-btn"
          >
            Cities
          </button>
        </div>

        <div
          style={{
            marginTop: 20,
            fontSize: 10,
            color: "oklch(0.35 0 0)",
            letterSpacing: "0.06em",
          }}
        >
          Press P or ESC to resume
        </div>
      </div>
    </div>
  );
}

// ─── Fail overlay ─────────────────────────────────────────────────────────────
function FailOverlay({
  score,
  cityName,
  onRestart,
  onMenu,
}: {
  score: number;
  cityName: string;
  onRestart: () => void;
  onMenu: () => void;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(0,0,0,0.78)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
      }}
      data-ocid="fail-overlay"
    >
      <div
        style={{
          ...panel,
          textAlign: "center",
          padding: "40px 52px",
          border: "1px solid oklch(0.55 0.22 25 / 0.5)",
          maxWidth: 360,
          animation: "failIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      >
        <div style={{ fontSize: 48, marginBottom: 8 }}>🚨</div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 800,
            color: "oklch(0.78 0.22 25)",
            marginBottom: 4,
            letterSpacing: "-0.02em",
          }}
        >
          LEVEL FAILED
        </div>
        <div
          style={{
            fontSize: 12,
            color: "oklch(0.45 0.06 250)",
            marginBottom: 4,
          }}
        >
          {cityName}
        </div>
        <div
          style={{ fontSize: 13, color: "oklch(0.55 0 0)", marginBottom: 24 }}
        >
          Too many traffic violations.
        </div>
        <div
          style={{
            fontSize: 13,
            color: "oklch(0.55 0 0)",
            textTransform: "uppercase",
            letterSpacing: "0.12em",
            marginBottom: 4,
          }}
        >
          Final Score
        </div>
        <div
          style={{
            fontSize: 40,
            fontWeight: 800,
            fontFamily: "monospace",
            color: score >= 0 ? "oklch(0.78 0.18 168)" : "oklch(0.68 0.22 25)",
            marginBottom: 28,
          }}
        >
          {score}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button
            type="button"
            onClick={onRestart}
            style={{
              background: "oklch(0.70 0.20 168)",
              color: "#000",
              border: "none",
              borderRadius: 8,
              padding: "12px 28px",
              fontSize: 15,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.04em",
            }}
            data-ocid="restart-btn"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={onMenu}
            style={{
              background: "rgba(255,255,255,0.06)",
              color: "oklch(0.70 0 0)",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 8,
              padding: "12px 28px",
              fontSize: 15,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.04em",
            }}
            data-ocid="menu-btn"
          >
            Cities
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Audio Control Widget ─────────────────────────────────────────────────────
function AudioControls({
  muted,
  volume,
  onToggleMute,
  onVolumeChange,
}: {
  muted: boolean;
  volume: number;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
}) {
  return (
    <div
      style={{
        ...panel,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "7px 10px",
        minWidth: 120,
      }}
      data-ocid="audio-controls"
    >
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? "Unmute" : "Mute"}
        title="Toggle mute (M)"
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          fontSize: 16,
          lineHeight: 1,
          padding: 0,
          color: muted ? "oklch(0.50 0 0)" : "oklch(0.82 0.06 250)",
          transition: "color 0.15s",
          flexShrink: 0,
        }}
        data-ocid="audio-mute-toggle"
      >
        {muted ? "🔇" : volume < 0.4 ? "🔉" : "🔊"}
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={muted ? 0 : volume}
        onChange={(e) => {
          const v = Number.parseFloat(e.target.value);
          onVolumeChange(v);
          if (v > 0 && muted) onToggleMute();
        }}
        aria-label="Master volume"
        data-ocid="audio-volume-slider"
        style={{
          width: 72,
          accentColor: "oklch(0.70 0.20 168)",
          cursor: "pointer",
        }}
      />
    </div>
  );
}

// ─── Main HUD ─────────────────────────────────────────────────────────────────
export default function SpeedHUD() {
  const speed = useGameStore((s) => s.carState.speed);
  const carPosition = useGameStore((s) => s.carState.position);
  const signs = useGameStore((s) => s.signs);
  const score = useGameStore((s) => s.score);
  const activeSignId = useGameStore((s) => s.activeSignId);
  const combo = useGameStore((s) => s.combo);
  const violationCount = useGameStore((s) => s.violationCount);
  const gamePhase = useGameStore((s) => s.gamePhase);
  const offRoad = useGameStore((s) => s.offRoad);
  const resetGame = useGameStore((s) => s.resetGame);
  const activeCityId = useGameStore((s) => s.activeCityId);
  const maxViolations = useGameStore((s) => s.maxViolations);
  const missions = useGameStore((s) => s.missions);
  const isPaused = useGameStore((s) => s.isPaused);
  const missionElapsedSeconds = useGameStore((s) => s.missionElapsedSeconds);
  const currentMissionIndex = useGameStore((s) => s.currentMissionIndex);
  const missionPhase = useGameStore((s) => s.missionPhase);
  const togglePause = useGameStore((s) => s.togglePause);

  const { tryUnlock, returnToMenu, unlockedCities, bestScores } =
    useProgressionStore();

  void unlockedCities;
  void bestScores;

  const cityConfig =
    CITY_CONFIGS.find((c) => c.id === activeCityId) ?? CITY_CONFIGS[0];

  // ── Audio state ────────────────────────────────────────────────────────
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.7);

  // M key toggles mute; P/Escape toggles pause
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyM") {
        setAudioMuted((m) => !m);
      }
      if (e.code === "KeyP" || e.code === "Escape") {
        const phase = useGameStore.getState().gamePhase;
        if (phase === "playing" || phase === "paused") {
          togglePause();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [togglePause]);

  // When a level ends, record score and attempt unlock
  const scoreSavedRef = useRef(false);
  useEffect(() => {
    if (
      (gamePhase === "completed" || gamePhase === "failed") &&
      !scoreSavedRef.current
    ) {
      scoreSavedRef.current = true;
      tryUnlock(activeCityId, score.total, cityConfig.unlockThreshold);
    }
    if (gamePhase === "playing") {
      scoreSavedRef.current = false;
    }
  }, [
    gamePhase,
    activeCityId,
    score.total,
    cityConfig.unlockThreshold,
    tryUnlock,
  ]);

  const kmh = Math.round(speed * 3.6);
  const isMoving = kmh > 1;
  const isFast = kmh >= 60;
  const activeSign = signs.find((s) => s.id === activeSignId && !s.triggered);

  // Compute finish distance for current mission
  const currentMission = missions[currentMissionIndex] ?? null;
  const finishDistance = currentMission
    ? Math.max(currentMission.endpoint - carPosition[2], 0)
    : 0;

  // Toast: show last event for 3.5 seconds
  const lastEvent = score.events[0];
  const [showToast, setShowToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevEventTime = useRef(0);

  // Score flash on change
  const [scoreFlash, setScoreFlash] = useState<"positive" | "negative" | null>(
    null,
  );
  const prevScore = useRef(score.total);

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.timestamp === prevEventTime.current) return;
    prevEventTime.current = lastEvent.timestamp;
    setShowToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setShowToast(false), 3500);
  }, [lastEvent]);

  useEffect(() => {
    if (score.total !== prevScore.current) {
      setScoreFlash(score.total > prevScore.current ? "positive" : "negative");
      prevScore.current = score.total;
      const t = setTimeout(() => setScoreFlash(null), 600);
      return () => clearTimeout(t);
    }
  }, [score.total]);

  // Speed color: green normal, yellow near limit, red over
  const speedLimit = activeSign?.speedLimit;
  let speedColor = "oklch(0.78 0.18 168)";
  if (!isMoving) speedColor = "oklch(0.40 0 0)";
  else if (speedLimit !== undefined) {
    if (kmh > speedLimit + 10) speedColor = "oklch(0.68 0.22 25)";
    else if (kmh > speedLimit) speedColor = "oklch(0.78 0.20 70)";
  }

  const showObjective = !offRoad && !!activeSign && missionPhase === "playing";
  const showMissionTimer =
    missionPhase === "playing" &&
    gamePhase === "playing" &&
    currentMission !== null;

  void MAX_VIOLATIONS;

  return (
    <>
      {/* ── Audio system (no DOM output) ── */}
      <AudioManager muted={audioMuted} volume={audioVolume} />

      {/* ── Pause overlay (highest z-index while playing/paused) ── */}
      {isPaused && (
        <PauseOverlay
          onResume={togglePause}
          onRestart={resetGame}
          onMenu={returnToMenu}
        />
      )}

      {/* ── Fail overlay ── */}
      {gamePhase === "failed" && (
        <FailOverlay
          score={score.total}
          cityName={cityConfig.name}
          onRestart={resetGame}
          onMenu={returnToMenu}
        />
      )}

      {/* ── Mission Timer Bar (top center, always visible during mission) ── */}
      {showMissionTimer && currentMission && (
        <MissionTimerBar
          missionIndex={currentMissionIndex}
          totalMissions={missions.length}
          missionTitle={currentMission.title}
          timeLimit={currentMission.timeLimit}
          elapsed={missionElapsedSeconds}
          finishDistance={finishDistance}
        />
      )}

      {/* ── Off-road vignette ── */}
      {offRoad && missionPhase === "playing" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 5,
            background:
              "radial-gradient(ellipse at center, transparent 40%, oklch(0.45 0.22 25 / 0.55) 100%)",
            animation: "offRoadPulse 1.5s ease-in-out infinite",
          }}
          data-ocid="offroad-vignette"
        />
      )}

      {/* ── Off-road banner ── */}
      {offRoad && missionPhase === "playing" && (
        <div
          className="absolute select-none"
          style={{
            top: 80,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 10,
          }}
          data-ocid="offroad-banner"
        >
          <div
            style={{
              ...panel,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 20px",
              borderColor: "oklch(0.60 0.22 25 / 0.5)",
              color: "oklch(0.78 0.22 25)",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            ⚠️ Off Road — Return to road
          </div>
        </div>
      )}

      {/* ── Objective banner (center, below off-road or alone) ── */}
      {showObjective && (
        <div
          className="absolute select-none"
          style={{
            top: 80,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 10,
          }}
          data-ocid="objective-banner"
        >
          <div
            style={{
              ...panel,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 20px",
              borderColor: "oklch(0.70 0.20 70 / 0.4)",
              animation: "pulse 1.5s infinite",
            }}
          >
            <span style={{ fontSize: 20 }}>{signIcon(activeSign.type)}</span>
            <div>
              <div
                style={{
                  fontSize: 10,
                  color: "oklch(0.55 0.10 70)",
                  textTransform: "uppercase",
                  letterSpacing: "0.12em",
                }}
              >
                Objective
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: "oklch(0.92 0.08 70)",
                }}
              >
                {signLabel(activeSign.type, activeSign.speedLimit)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── City badge (top-left) ── */}
      {(missionPhase === "playing" || isPaused) && (
        <div
          className="absolute top-6 left-6 select-none"
          style={{ zIndex: 10 }}
          data-ocid="city-badge"
        >
          <div
            style={{
              ...panel,
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 12px",
              borderColor: `${cityConfig.difficultyColor}44`,
            }}
          >
            <span
              style={{
                fontSize: 10,
                color: cityConfig.difficultyColor,
                fontWeight: 700,
                letterSpacing: "0.1em",
              }}
            >
              {cityConfig.subtitle.toUpperCase()}
            </span>
            <span
              style={{
                width: 1,
                height: 10,
                background: "rgba(255,255,255,0.12)",
              }}
            />
            <span
              style={{
                fontSize: 12,
                color: "oklch(0.75 0.05 80)",
                fontWeight: 600,
              }}
            >
              {cityConfig.name}
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: cityConfig.difficultyColor,
                background: `${cityConfig.difficultyColor}18`,
                border: `1px solid ${cityConfig.difficultyColor}33`,
                borderRadius: 5,
                padding: "1px 6px",
              }}
            >
              {cityConfig.difficulty}
            </span>
          </div>
        </div>
      )}

      {/* ── Pause button (top-left, below city badge) ── */}
      {(missionPhase === "playing" || isPaused) && (
        <div
          className="absolute select-none"
          style={{ top: 68, left: 24, zIndex: 10 }}
        >
          <button
            type="button"
            onClick={togglePause}
            aria-label={isPaused ? "Resume game" : "Pause game"}
            title="Pause / Resume (P)"
            style={{
              ...panel,
              padding: "5px 10px",
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: isPaused
                ? "oklch(0.70 0.20 168 / 0.20)"
                : "rgba(10,14,20,0.88)",
              borderColor: isPaused
                ? "oklch(0.70 0.20 168 / 0.5)"
                : "rgba(255,255,255,0.10)",
              cursor: "pointer",
              border: "1px solid rgba(255,255,255,0.10)",
              fontSize: 12,
              fontWeight: 700,
              color: isPaused ? "oklch(0.70 0.20 168)" : "oklch(0.50 0 0)",
              transition: "all 0.15s",
            }}
            data-ocid="pause-button"
          >
            {isPaused ? "▶" : "⏸"}{" "}
            <span style={{ fontSize: 10, letterSpacing: "0.06em" }}>P</span>
          </button>
        </div>
      )}

      {/* ── Combo badge ── */}
      {combo.count >= 2 && missionPhase === "playing" && (
        <div
          className="absolute select-none"
          style={{ top: 110, left: 24, zIndex: 10 }}
          data-ocid="combo-badge"
        >
          <ComboBadge count={combo.count} multiplier={combo.multiplier} />
        </div>
      )}

      {/* ── Audio controls (top-right) ── */}
      <div
        className="absolute top-6 right-6 select-none"
        style={{ zIndex: 10 }}
      >
        <AudioControls
          muted={audioMuted}
          volume={audioVolume}
          onToggleMute={() => setAudioMuted((m) => !m)}
          onVolumeChange={setAudioVolume}
        />
      </div>

      {/* ── Bottom-right cluster ── */}
      <div
        className="absolute bottom-6 right-6 select-none flex flex-col gap-3"
        data-ocid="speed-hud"
        style={{ zIndex: 10 }}
      >
        {/* Speed readout */}
        <div style={{ ...panel, minWidth: 140 }}>
          <div
            style={{
              fontSize: 10,
              color: "oklch(0.45 0 0)",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              marginBottom: 4,
            }}
          >
            Speed
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span
              className="tabular-nums font-mono font-bold"
              style={{
                fontSize: 32,
                color: speedColor,
                transition: "color 0.3s",
                animation: isFast
                  ? "speedPulse 0.6s ease-in-out infinite"
                  : "none",
              }}
              data-ocid="speed-value"
            >
              {kmh}
            </span>
            <span
              style={{
                fontSize: 11,
                color: "oklch(0.45 0 0)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              km/h
            </span>
          </div>
          {speedLimit !== undefined && (
            <div
              style={{ fontSize: 10, color: "oklch(0.50 0 0)", marginTop: 2 }}
            >
              Limit: {speedLimit} km/h
            </div>
          )}
        </div>

        {/* Score */}
        <div
          style={{
            ...panel,
            minWidth: 140,
            transition: "border-color 0.3s",
            borderColor:
              scoreFlash === "positive"
                ? "oklch(0.65 0.18 145 / 0.6)"
                : scoreFlash === "negative"
                  ? "oklch(0.60 0.22 25 / 0.6)"
                  : "rgba(255,255,255,0.10)",
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: "oklch(0.45 0 0)",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              marginBottom: 4,
            }}
          >
            Score
          </div>
          <div
            className="tabular-nums font-mono font-bold"
            style={{
              fontSize: 22,
              transition: "color 0.3s, transform 0.15s",
              transform: scoreFlash ? "scale(1.08)" : "scale(1)",
              color:
                score.total >= 0
                  ? "oklch(0.78 0.18 168)"
                  : "oklch(0.68 0.22 25)",
            }}
            data-ocid="score-value"
          >
            {score.total}
          </div>
        </div>

        {/* Violations */}
        <div style={{ ...panel, minWidth: 140 }}>
          <div
            style={{
              fontSize: 10,
              color: "oklch(0.45 0 0)",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            Violations ({violationCount}/{maxViolations})
          </div>
          <ViolationDots count={violationCount} max={maxViolations} />
          {violationCount >= maxViolations - 1 &&
            violationCount < maxViolations && (
              <div
                style={{
                  fontSize: 10,
                  color: "oklch(0.68 0.22 25)",
                  marginTop: 6,
                  fontWeight: 600,
                }}
              >
                ⚠ One more = FAIL
              </div>
            )}
        </div>
      </div>

      {/* ── Toast notification ── */}
      {showToast && lastEvent && (
        <div
          className="absolute select-none"
          style={{ top: 24, right: 24, zIndex: 20 }}
          data-ocid="sign-toast"
        >
          <EventToast message={lastEvent.message} outcome={lastEvent.outcome} />
        </div>
      )}

      {/* CSS animations */}
      <style>{`
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 0 oklch(0.70 0.20 70 / 0.3); }
          50%       { box-shadow: 0 0 0 6px oklch(0.70 0.20 70 / 0); }
        }
        @keyframes toastIn {
          from { opacity: 0; transform: translateY(-8px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes failIn {
          from { opacity: 0; transform: scale(0.88); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes comboIn {
          from { opacity: 0; transform: scale(0.8); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes speedPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50%      { transform: scale(1.06); opacity: 0.85; }
        }
        @keyframes offRoadPulse {
          0%, 100% { opacity: 0.7; }
          50%      { opacity: 1; }
        }
        @keyframes urgentPulse {
          0%, 100% { opacity: 1; }
          50%      { opacity: 0.4; }
        }
      `}</style>
    </>
  );
}
