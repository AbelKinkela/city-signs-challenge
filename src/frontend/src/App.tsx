import { useEffect, useMemo, useRef } from "react";
import CompletionScreen from "./components/CompletionScreen";
import GameScene from "./components/GameScene";
import LevelSelectScreen from "./components/LevelSelectScreen";
import MissionStartOverlay from "./components/MissionStartOverlay";
import MissionSummaryOverlay from "./components/MissionSummaryOverlay";
import TutorialScreen from "./components/TutorialScreen";
import { CITY_CONFIGS } from "./data/cityLevels";
import { useGameStore } from "./store/gameStore";
import { useProgressionStore } from "./store/progressionStore";
import type { MissionProgress } from "./types/game";

const TUTORIAL_KEY = "tutorialCompleted";

export default function App() {
  const screen = useProgressionStore((s) => s.screen);
  const showTutorialFn = useProgressionStore((s) => s.showTutorial);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (!localStorage.getItem(TUTORIAL_KEY)) {
      showTutorialFn();
    }
  }, [showTutorialFn]);

  return (
    <div
      className="w-screen h-screen overflow-hidden bg-background"
      data-ocid="app-root"
    >
      {screen === "tutorial" && (
        <ScreenWrapper key="tutorial">
          <TutorialScreen />
        </ScreenWrapper>
      )}
      {screen === "menu" && (
        <ScreenWrapper key="menu">
          <LevelSelectScreen />
        </ScreenWrapper>
      )}
      {screen === "game" && (
        <ScreenWrapper key="game">
          <div className="relative w-full h-full">
            <GameScene />
            <GameOverlayController />
          </div>
        </ScreenWrapper>
      )}
    </div>
  );
}

// ─── Game Overlay Controller ─────────────────────────────────────────────────
// Orchestrates: mission init → start overlay → countdown → play → summary → next / completion

function GameOverlayController() {
  const gamePhase = useGameStore((s) => s.gamePhase);
  const missionPhase = useGameStore((s) => s.missionPhase);
  const currentMissionIndex = useGameStore((s) => s.currentMissionIndex);
  const missions = useGameStore((s) => s.missions);
  const missionResults = useGameStore((s) => s.missionResults);
  const activeCityId = useGameStore((s) => s.activeCityId);

  const setMissions = useGameStore((s) => s.setMissions);
  const beginMission = useGameStore((s) => s.beginMission);
  const startMissionPlay = useGameStore((s) => s.startMissionPlay);
  const advanceMission = useGameStore((s) => s.advanceMission);
  const buildCompletionData = useGameStore((s) => s.buildCompletionData);
  const unlockedCities = useProgressionStore((s) => s.unlockedCities);

  const cityConfig = useMemo(
    () => CITY_CONFIGS.find((c) => c.id === activeCityId) ?? CITY_CONFIGS[0],
    [activeCityId],
  );

  // Initialize missions once when game screen loads
  const initRef = useRef<number>(-1);
  useEffect(() => {
    if (initRef.current === activeCityId) return;
    initRef.current = activeCityId;

    const missionList: MissionProgress[] = cityConfig.missions.map((m) => ({
      ...m,
      timeLimitSeconds: m.timeLimit,
      current: 0,
      completed: false,
      failed: false,
      score: 0,
    }));
    setMissions(missionList);
  }, [activeCityId, cityConfig, setMissions]);

  // When missions are loaded and phase is "starting", kick off mission 0
  const startedRef = useRef(false);
  useEffect(() => {
    if (missions.length === 0) return;
    if (missionPhase !== "starting") return;
    if (startedRef.current) return;
    startedRef.current = true;
    beginMission(0);
  }, [missions, missionPhase, beginMission]);

  // Reset startedRef when game resets
  useEffect(() => {
    if (missionPhase === "starting") {
      startedRef.current = false;
    }
  }, [missionPhase]);

  const currentMission = missions[currentMissionIndex] ?? null;

  // Completion screen
  if (gamePhase === "completed" || missionPhase === "complete") {
    const completionData = buildCompletionData({
      maxViolations: cityConfig.maxViolations,
      unlockScore: cityConfig.unlockThreshold,
    });
    const nextCityConfig = CITY_CONFIGS.find((c) => c.id === activeCityId + 1);
    const nextCityId = nextCityConfig ? (nextCityConfig.id as number) : null;
    const nextUnlocked =
      nextCityId !== null &&
      (unlockedCities.includes(nextCityId) ||
        completionData.totalScore >= cityConfig.unlockThreshold);

    return (
      <CompletionScreen
        completionData={completionData}
        cityName={cityConfig.name}
        nextCityId={nextUnlocked ? nextCityId : null}
      />
    );
  }

  // Mission start overlay (countdown phase)
  if (
    (missionPhase === "starting" || missionPhase === "countdown") &&
    currentMission &&
    gamePhase !== "failed"
  ) {
    return (
      <MissionStartOverlay
        mission={currentMission}
        missionIndex={currentMissionIndex}
        totalMissions={missions.length}
        onCountdownDone={startMissionPlay}
      />
    );
  }

  // Per-mission summary overlay
  if (missionPhase === "summary") {
    const lastResult = missionResults[missionResults.length - 1];
    if (lastResult) {
      return (
        <MissionSummaryOverlay
          result={lastResult}
          missionIndex={currentMissionIndex}
          totalMissions={missions.length}
          isLastMission={currentMissionIndex >= missions.length - 1}
          onDone={advanceMission}
        />
      );
    }
  }

  return null;
}

function ScreenWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="w-full h-full"
      style={{ animation: "screenFadeIn 250ms ease-out forwards" }}
    >
      {children}
      <style>{`
        @keyframes screenFadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
