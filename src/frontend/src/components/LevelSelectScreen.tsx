/**
 * LevelSelectScreen – City selection UI for Stage 6.
 * Shows 3 city cards with difficulty, traffic count, sign count, and best score.
 * Locked cities show a padlock and the score required to unlock them.
 */
import { useState } from "react";
import type React from "react";
import { CITY_CONFIGS, type CityConfig } from "../data/cityLevels";
import { useGameStore } from "../store/gameStore";
import { useProgressionStore } from "../store/progressionStore";

// ─── Shared styles ─────────────────────────────────────────────────────────────
const glass: React.CSSProperties = {
  background: "rgba(12,16,24,0.92)",
  border: "1px solid rgba(255,255,255,0.09)",
  borderRadius: 16,
  backdropFilter: "blur(18px)",
};

const btn: React.CSSProperties = {
  border: "none",
  borderRadius: 10,
  padding: "11px 28px",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
  letterSpacing: "0.05em",
  transition: "opacity 0.15s, transform 0.1s",
};

// ─── Star Rating ───────────────────────────────────────────────────────────────
const STAR_KEYS = ["star-1", "star-2", "star-3"] as const;

function Stars({ difficulty }: { difficulty: CityConfig["difficulty"] }) {
  const count = difficulty === "Easy" ? 1 : difficulty === "Medium" ? 2 : 3;
  return (
    <span style={{ fontSize: 13, letterSpacing: 2 }}>
      {STAR_KEYS.map((key, i) => (
        <span key={key} style={{ opacity: i < count ? 1 : 0.2 }}>
          ★
        </span>
      ))}
    </span>
  );
}

// ─── Earned Star Rating ────────────────────────────────────────────────────────
const EARNED_STAR_KEYS = [
  "earned-star-1",
  "earned-star-2",
  "earned-star-3",
] as const;

function EarnedStars({ count }: { count: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        borderTop: "1px solid rgba(255,255,255,0.06)",
        paddingTop: 10,
        marginTop: 10,
      }}
    >
      <span
        style={{
          fontSize: 9,
          color: "oklch(0.40 0 0)",
          letterSpacing: "0.1em",
          textTransform: "uppercase",
        }}
      >
        Rating
      </span>
      <span style={{ display: "flex", gap: 3, marginLeft: 4 }}>
        {EARNED_STAR_KEYS.map((key, i) => (
          <span
            key={key}
            style={{
              fontSize: 16,
              color: i < count ? "oklch(0.82 0.20 80)" : "oklch(0.30 0 0)",
              lineHeight: 1,
              textShadow:
                i < count ? "0 0 8px oklch(0.82 0.20 80 / 0.55)" : "none",
            }}
          >
            {i < count ? "★" : "☆"}
          </span>
        ))}
      </span>
    </div>
  );
}

// ─── Single City Card ──────────────────────────────────────────────────────────
function CityCard({
  city,
  unlocked,
  bestScore,
  earnedStars,
  selected,
  onSelect,
}: {
  city: CityConfig;
  unlocked: boolean;
  bestScore: number;
  earnedStars: number | undefined;
  selected: boolean;
  onSelect: () => void;
}) {
  const prevCity = CITY_CONFIGS.find((c) => c.id === city.id - 1);
  const neededScore = prevCity?.unlockThreshold ?? 0;

  return (
    <button
      type="button"
      onClick={unlocked ? onSelect : undefined}
      style={{
        ...glass,
        width: "100%",
        padding: "20px 22px",
        textAlign: "left",
        cursor: unlocked ? "pointer" : "not-allowed",
        opacity: unlocked ? 1 : 0.52,
        outline: "none",
        border: selected
          ? `1.5px solid ${city.difficultyColor}`
          : "1px solid rgba(255,255,255,0.09)",
        boxShadow: selected ? `0 0 18px ${city.difficultyColor}33` : "none",
        transition: "border 0.18s, box-shadow 0.18s, opacity 0.18s",
        position: "relative",
        overflow: "hidden",
      }}
      data-ocid={`city-card.${city.id}`}
      aria-label={`${city.name} – ${city.difficulty}`}
      aria-pressed={selected}
      aria-disabled={!unlocked}
    >
      {/* Lock overlay */}
      {!unlocked && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.52)",
            borderRadius: 16,
            gap: 6,
            zIndex: 2,
          }}
        >
          <span style={{ fontSize: 28 }}>🔒</span>
          <span
            style={{
              fontSize: 11,
              color: "oklch(0.55 0 0)",
              fontWeight: 600,
              letterSpacing: "0.08em",
              textAlign: "center",
              padding: "0 16px",
            }}
          >
            Complete City {city.id - 1} with {neededScore}+ pts to unlock
          </span>
        </div>
      )}

      {/* Header row */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 12,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 10,
              color: "oklch(0.50 0 0)",
              textTransform: "uppercase",
              letterSpacing: "0.14em",
              marginBottom: 3,
            }}
          >
            {city.subtitle}
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: "oklch(0.94 0.04 80)",
              letterSpacing: "-0.02em",
            }}
          >
            {city.name}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 4,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: city.difficultyColor,
              background: `${city.difficultyColor}18`,
              border: `1px solid ${city.difficultyColor}44`,
              borderRadius: 6,
              padding: "2px 8px",
              letterSpacing: "0.06em",
            }}
          >
            {city.difficulty}
          </span>
          <Stars difficulty={city.difficulty} />
        </div>
      </div>

      {/* Description bullets */}
      <ul
        style={{
          margin: "0 0 14px 0",
          padding: 0,
          listStyle: "none",
          display: "flex",
          flexDirection: "column",
          gap: 3,
        }}
      >
        {city.description.map((line) => (
          <li
            key={line}
            style={{
              fontSize: 12,
              color: "oklch(0.58 0 0)",
              display: "flex",
              gap: 6,
              alignItems: "center",
            }}
          >
            <span style={{ color: city.difficultyColor, fontSize: 10 }}>▸</span>
            {line}
          </li>
        ))}
      </ul>

      {/* Stats row */}
      <div
        style={{
          display: "flex",
          gap: 14,
          borderTop: "1px solid rgba(255,255,255,0.06)",
          paddingTop: 12,
          alignItems: "flex-end",
        }}
      >
        <div>
          <div
            style={{
              fontSize: 9,
              color: "oklch(0.40 0 0)",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              marginBottom: 2,
            }}
          >
            Signs
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "oklch(0.80 0.05 80)",
            }}
          >
            {city.signs.length}
          </div>
        </div>
        <div>
          <div
            style={{
              fontSize: 9,
              color: "oklch(0.40 0 0)",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              marginBottom: 2,
            }}
          >
            Traffic
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "oklch(0.80 0.05 80)",
            }}
          >
            {city.trafficCount}
          </div>
        </div>
        <div>
          <div
            style={{
              fontSize: 9,
              color: "oklch(0.40 0 0)",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              marginBottom: 2,
            }}
          >
            Max Violations
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "oklch(0.68 0.22 25)",
            }}
          >
            {city.maxViolations}
          </div>
        </div>
        {bestScore > 0 && (
          <div style={{ marginLeft: "auto" }}>
            <div
              style={{
                fontSize: 9,
                color: "oklch(0.40 0 0)",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: 2,
              }}
            >
              Best Score
            </div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                fontFamily: "monospace",
                color: "oklch(0.72 0.18 168)",
              }}
            >
              {bestScore}
            </div>
          </div>
        )}
      </div>

      {/* Earned star rating row */}
      {earnedStars !== undefined && earnedStars > 0 && (
        <EarnedStars count={earnedStars} />
      )}
    </button>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────────────────
export default function LevelSelectScreen() {
  const { unlockedCities, bestScores, setCurrentCity, getStars } =
    useProgressionStore();
  const startGame = useProgressionStore((s) => s.startGame);
  const startCity = useGameStore((s) => s.startCity);

  const [selectedId, setSelectedId] = useState<1 | 2 | 3>(1);
  const selectedCity = CITY_CONFIGS.find((c) => c.id === selectedId)!;
  const isSelectedUnlocked = unlockedCities.includes(selectedId);

  function handlePlay() {
    if (!isSelectedUnlocked) return;
    setCurrentCity(selectedId);
    startCity(selectedCity.id, selectedCity.signs, selectedCity.maxViolations);
    startGame();
  }

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background:
          "radial-gradient(ellipse at 50% 0%, oklch(0.18 0.06 250 / 0.8) 0%, oklch(0.06 0.02 250) 70%)",
        padding: "24px 16px",
        overflow: "auto",
      }}
      data-ocid="level-select.page"
    >
      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: "oklch(0.55 0.14 250)",
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            marginBottom: 10,
          }}
        >
          City Signs Challenge
        </div>
        <h1
          style={{
            margin: 0,
            fontSize: 36,
            fontWeight: 900,
            color: "oklch(0.96 0.06 80)",
            letterSpacing: "-0.04em",
            lineHeight: 1.1,
          }}
        >
          Select City
        </h1>
        <p
          style={{
            margin: "10px 0 0",
            fontSize: 13,
            color: "oklch(0.50 0 0)",
            maxWidth: 340,
          }}
        >
          Obey signs, avoid violations, unlock harder cities.
        </p>
      </div>

      {/* City cards */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          width: "100%",
          maxWidth: 420,
          marginBottom: 24,
        }}
        data-ocid="level-select.list"
      >
        {CITY_CONFIGS.map((city) => (
          <CityCard
            key={city.id}
            city={city}
            unlocked={unlockedCities.includes(city.id)}
            bestScore={bestScores[city.id] ?? 0}
            earnedStars={getStars(city.id)}
            selected={selectedId === city.id}
            onSelect={() => setSelectedId(city.id as 1 | 2 | 3)}
          />
        ))}
      </div>

      {/* Play button */}
      <button
        type="button"
        onClick={handlePlay}
        disabled={!isSelectedUnlocked}
        style={{
          ...btn,
          background: isSelectedUnlocked
            ? selectedCity.difficultyColor
            : "rgba(255,255,255,0.08)",
          color: isSelectedUnlocked ? "#000" : "oklch(0.40 0 0)",
          fontSize: 16,
          padding: "14px 48px",
          boxShadow: isSelectedUnlocked
            ? `0 4px 24px ${selectedCity.difficultyColor}55`
            : "none",
          cursor: isSelectedUnlocked ? "pointer" : "not-allowed",
        }}
        data-ocid="level-select.play_button"
      >
        {isSelectedUnlocked ? `Drive in ${selectedCity.name} →` : "🔒 Locked"}
      </button>

      {/* Reset progress */}
      <button
        type="button"
        onClick={() => useProgressionStore.getState().resetProgress()}
        style={{
          ...btn,
          marginTop: 16,
          background: "transparent",
          color: "oklch(0.38 0 0)",
          fontSize: 11,
          padding: "6px 14px",
        }}
        data-ocid="level-select.reset_button"
      >
        Reset Progress
      </button>
    </div>
  );
}
