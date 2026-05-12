import { useEffect, useRef, useState } from "react";
import { CITY_CONFIGS } from "../data/cityLevels";
import { useGameStore } from "../store/gameStore";
import { useProgressionStore } from "../store/progressionStore";
import type { LevelCompletionData, MissionResult } from "../types/game";

// ─── Star Display ─────────────────────────────────────────────────────────────

function StarDisplay({ rating }: { rating: 1 | 2 | 3 }) {
  return (
    <div
      className="flex gap-3 justify-center my-4"
      data-ocid="completion.stars"
    >
      {[1, 2, 3].map((n) => (
        <svg
          key={n}
          role="img"
          aria-label={n <= rating ? `Star ${n} earned` : `Star ${n} unearned`}
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill={n <= rating ? "oklch(0.82 0.20 80)" : "oklch(0.28 0 0)"}
          stroke={n <= rating ? "oklch(0.70 0.18 80)" : "oklch(0.38 0 0)"}
          strokeWidth="1.5"
          style={{
            filter:
              n <= rating
                ? "drop-shadow(0 0 6px oklch(0.82 0.20 80 / 0.5))"
                : "none",
          }}
        >
          <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
        </svg>
      ))}
    </div>
  );
}

// ─── Mission Row ──────────────────────────────────────────────────────────────

function MissionRow({
  result,
  index,
}: { result: MissionResult; index: number }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border bg-card"
      data-ocid={`completion.mission.item.${index + 1}`}
    >
      {/* Pass/Fail icon */}
      <span
        className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold"
        style={{
          background: result.passed
            ? "oklch(0.72 0.18 145 / 0.18)"
            : "oklch(0.6 0.2 22 / 0.18)",
          color: result.passed ? "oklch(0.72 0.18 145)" : "oklch(0.7 0.2 22)",
          border: `1px solid ${result.passed ? "oklch(0.72 0.18 145 / 0.35)" : "oklch(0.6 0.2 22 / 0.35)"}`,
        }}
        aria-label={result.passed ? "Mission passed" : "Mission failed"}
      >
        {result.passed ? "✓" : "✗"}
      </span>

      {/* Title + description */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">
          {result.title}
        </p>
        <p className="text-xs text-muted-foreground truncate">
          {result.description}
        </p>
      </div>

      {/* Score + time */}
      <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
        <span
          className="font-mono text-sm font-bold"
          style={{
            color: result.passed ? "oklch(0.75 0.12 180)" : "oklch(0.55 0 0)",
          }}
        >
          {result.passed ? `+${result.score}` : "0"}
        </span>
        {result.timeTaken !== undefined && (
          <span
            className="font-mono text-xs"
            style={{ color: "oklch(0.45 0 0)" }}
          >
            {Math.floor(result.timeTaken / 60)}:
            {String(result.timeTaken % 60).padStart(2, "0")}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Stat Pill ────────────────────────────────────────────────────────────────

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-3 rounded-lg border border-border bg-muted/40">
      <span className="hud-label">{label}</span>
      <span className="font-mono font-bold text-lg text-foreground">
        {value}
      </span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface CompletionScreenProps {
  completionData: LevelCompletionData;
  cityName: string;
  nextCityId: number | null;
}

export default function CompletionScreen({
  completionData,
  cityName,
  nextCityId,
}: CompletionScreenProps) {
  const [visible, setVisible] = useState(false);
  const hasRun = useRef(false);

  const resetGame = useGameStore((s) => s.resetGame);
  const setCurrentCity = useProgressionStore((s) => s.setCurrentCity);
  const startGame = useProgressionStore((s) => s.startGame);
  const returnToMenu = useProgressionStore((s) => s.returnToMenu);

  const {
    totalScore,
    timeElapsed,
    violationCount,
    missionResults,
    starRating,
  } = completionData;

  // Determine pass/fail: majority of missions passed
  const passedCount = missionResults.filter((r) => r.passed).length;
  const isLevelComplete =
    missionResults.length === 0 || passedCount > missionResults.length / 2;

  // Format elapsed time as mm:ss
  const minutes = Math.floor(timeElapsed / 60);
  const seconds = timeElapsed % 60;
  const timeString = `${minutes}:${String(seconds).padStart(2, "0")}`;

  // Fade in on mount + persist progression (runs once)
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
  }, []);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    const cityConfig =
      CITY_CONFIGS.find((c) => c.id === completionData.cityId) ??
      CITY_CONFIGS[0];
    const { saveStar, tryUnlock } = useProgressionStore.getState();
    saveStar(completionData.cityId, starRating);
    tryUnlock(completionData.cityId, totalScore, cityConfig.unlockThreshold);
  }, [completionData.cityId, starRating, totalScore]);

  const handleNextCity = () => {
    if (!nextCityId) return;
    setCurrentCity(nextCityId);
    resetGame();
    startGame();
  };

  const handleMenu = () => {
    returnToMenu();
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-4"
      style={{
        background: "oklch(0.08 0 0 / 0.75)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        opacity: visible ? 1 : 0,
        transition: "opacity 0.3s ease",
      }}
      data-ocid="completion.dialog"
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-border shadow-2xl overflow-hidden"
        style={{ background: "oklch(0.15 0 0)" }}
      >
        {/* Top accent bar */}
        <div
          className="h-1 w-full"
          style={{
            background: isLevelComplete
              ? "linear-gradient(90deg, oklch(0.72 0.18 145), oklch(0.75 0.12 180))"
              : "linear-gradient(90deg, oklch(0.6 0.2 22), oklch(0.55 0.18 25))",
          }}
        />

        <div className="p-6 flex flex-col gap-5">
          {/* Header */}
          <div className="text-center">
            <p className="text-xs font-semibold tracking-widest uppercase text-muted-foreground mb-1">
              {cityName}
            </p>
            <h1
              className="text-2xl font-bold tracking-tight"
              style={{
                color: isLevelComplete
                  ? "oklch(0.72 0.18 145)"
                  : "oklch(0.7 0.2 22)",
              }}
              data-ocid="completion.title"
            >
              {isLevelComplete ? "Level Complete!" : "Mission Failed"}
            </h1>

            {/* Stars */}
            <StarDisplay rating={starRating} />
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-2" data-ocid="completion.stats">
            <StatPill label="Score" value={String(totalScore)} />
            <StatPill label="Time" value={timeString} />
            <StatPill label="Violations" value={String(violationCount)} />
          </div>

          {/* Mission results */}
          {missionResults.length > 0 && (
            <div
              className="flex flex-col gap-2"
              data-ocid="completion.missions.list"
            >
              <p className="text-xs font-semibold tracking-widest uppercase text-muted-foreground">
                Missions
              </p>
              {missionResults.map((r, i) => (
                <MissionRow key={r.missionId} result={r} index={i} />
              ))}
            </div>
          )}

          {/* Actions */}
          <div
            className="flex flex-col gap-2 pt-1"
            data-ocid="completion.actions"
          >
            {nextCityId && (
              <button
                type="button"
                onClick={handleNextCity}
                className="w-full py-3 rounded-xl font-bold text-sm tracking-wide transition-smooth"
                style={{
                  background: "oklch(0.65 0.08 265)",
                  color: "oklch(0.98 0 0)",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.background =
                    "oklch(0.72 0.10 265)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.background =
                    "oklch(0.65 0.08 265)";
                }}
                data-ocid="completion.next_city_button"
              >
                Play Next City →
              </button>
            )}
            <button
              type="button"
              onClick={handleMenu}
              className="w-full py-3 rounded-xl font-bold text-sm tracking-wide border border-border transition-smooth"
              style={{
                background: "oklch(0.20 0 0)",
                color: "oklch(0.75 0 0)",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background =
                  "oklch(0.25 0 0)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background =
                  "oklch(0.20 0 0)";
              }}
              data-ocid="completion.back_to_menu_button"
            >
              Back to Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
