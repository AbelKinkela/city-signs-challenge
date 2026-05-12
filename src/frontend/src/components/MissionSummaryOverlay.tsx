/**
 * MissionSummaryOverlay — shown after a mission ends, before the next begins.
 * Auto-advances after a brief pause (3.5 seconds).
 */
import { useEffect, useRef, useState } from "react";
import type { MissionResult } from "../types/game";

interface Props {
  result: MissionResult;
  missionIndex: number;
  totalMissions: number;
  isLastMission: boolean;
  onDone: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function MissionSummaryOverlay({
  result,
  missionIndex,
  totalMissions,
  isLastMission,
  onDone,
}: Props) {
  const [progress, setProgress] = useState(0);
  const doneRef = useRef(false);
  const DURATION = 3500; // ms

  useEffect(() => {
    const start = performance.now();
    let raf: number;

    function tick(now: number) {
      const elapsed = now - start;
      setProgress(Math.min(elapsed / DURATION, 1));
      if (elapsed < DURATION) {
        raf = requestAnimationFrame(tick);
      } else if (!doneRef.current) {
        doneRef.current = true;
        onDone();
      }
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  const passed = result.passed;
  const accentColor = passed ? "oklch(0.72 0.18 145)" : "oklch(0.68 0.22 25)";
  const bgAccent = passed
    ? "oklch(0.72 0.18 145 / 0.12)"
    : "oklch(0.68 0.22 25 / 0.12)";

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.78)",
        backdropFilter: "blur(10px)",
        zIndex: 300,
        animation: "summaryIn 0.35s ease-out",
      }}
      data-ocid="mission-summary-overlay"
    >
      <div
        style={{
          background: "rgba(10,14,20,0.95)",
          border: `1px solid ${accentColor}`,
          borderRadius: 16,
          padding: "36px 44px",
          maxWidth: 420,
          width: "90%",
          textAlign: "center",
          boxShadow: `0 0 40px ${accentColor.replace(")", " / 0.20)")}`,
        }}
      >
        {/* Badge */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: bgAccent,
            border: `2px solid ${accentColor}`,
            fontSize: 30,
            marginBottom: 14,
          }}
        >
          {passed ? "✓" : "✗"}
        </div>

        {/* Status */}
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            letterSpacing: "0.04em",
            color: accentColor,
            marginBottom: 4,
          }}
          data-ocid="mission-summary.status"
        >
          {passed ? "MISSION PASSED" : "MISSION FAILED"}
        </div>

        {/* Mission name */}
        <div
          style={{
            fontSize: 13,
            color: "oklch(0.55 0.06 250)",
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: 22,
          }}
        >
          Mission {missionIndex + 1} of {totalMissions} — {result.title}
        </div>

        {/* Stats grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 10,
            marginBottom: 22,
          }}
        >
          {[
            {
              label: "Score",
              value: passed ? `+${result.score}` : "0",
              color: passed ? "oklch(0.78 0.18 168)" : "oklch(0.50 0 0)",
            },
            {
              label: "Time",
              value: formatTime(result.timeTaken),
              color: "oklch(0.82 0.04 250)",
            },
            {
              label: "Violations",
              value: String(result.violations),
              color:
                result.violations > 0
                  ? "oklch(0.68 0.22 25)"
                  : "oklch(0.72 0.18 145)",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 10,
                padding: "10px 8px",
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: "oklch(0.45 0 0)",
                  textTransform: "uppercase",
                  letterSpacing: "0.10em",
                  marginBottom: 4,
                }}
              >
                {stat.label}
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  fontFamily: "monospace",
                  color: stat.color,
                }}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Next hint */}
        <div
          style={{
            fontSize: 12,
            color: "oklch(0.42 0 0)",
            marginBottom: 14,
          }}
        >
          {isLastMission
            ? "Calculating final score…"
            : `Mission ${missionIndex + 2} starting soon…`}
        </div>

        {/* Auto-advance progress bar */}
        <div
          style={{
            height: 3,
            background: "rgba(255,255,255,0.08)",
            borderRadius: 2,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${progress * 100}%`,
              background: accentColor,
              borderRadius: 2,
              transition: "width 0.05s linear",
            }}
          />
        </div>
      </div>

      <style>{`
        @keyframes summaryIn {
          from { opacity: 0; transform: scale(0.90); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
