/**
 * MissionStartOverlay — shown when a mission begins.
 * Displays mission number, name, objective, then a 3-2-1-GO countdown.
 * Calls onCountdownDone() when countdown reaches 0.
 */
import { useEffect, useRef, useState } from "react";
import type { MissionProgress } from "../types/game";

const panelBase: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 300,
};

interface Props {
  mission: MissionProgress;
  missionIndex: number;
  totalMissions: number;
  onCountdownDone: () => void;
}

export default function MissionStartOverlay({
  mission,
  missionIndex,
  totalMissions,
  onCountdownDone,
}: Props) {
  const [phase, setPhase] = useState<"announce" | "countdown" | "go">(
    "announce",
  );
  const [count, setCount] = useState(3);
  const doneRef = useRef(false);

  useEffect(() => {
    // 2s announce, then 3-2-1, then GO for 0.8s, then call done
    const announceTimer = setTimeout(() => setPhase("countdown"), 2000);
    return () => clearTimeout(announceTimer);
  }, []);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (count <= 0) {
      setPhase("go");
      const goTimer = setTimeout(() => {
        if (!doneRef.current) {
          doneRef.current = true;
          onCountdownDone();
        }
      }, 800);
      return () => clearTimeout(goTimer);
    }
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, count, onCountdownDone]);

  const missionNumber = missionIndex + 1;
  const bgColor =
    phase === "go" ? "rgba(0, 0, 0, 0.55)" : "rgba(0, 0, 0, 0.82)";

  return (
    <div
      style={{
        ...panelBase,
        background: bgColor,
        backdropFilter: "blur(12px)",
        transition: "background 0.3s",
      }}
      data-ocid="mission-start-overlay"
    >
      {phase === "announce" && (
        <div
          style={{
            textAlign: "center",
            animation: "missionIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
            maxWidth: 480,
            padding: "0 24px",
          }}
        >
          {/* Mission number badge */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
              borderRadius: 30,
              padding: "5px 16px",
              marginBottom: 20,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "oklch(0.70 0.20 168)",
              }}
            >
              Mission {missionNumber} of {totalMissions}
            </span>
          </div>

          {/* Mission title */}
          <h1
            style={{
              fontSize: 42,
              fontWeight: 900,
              color: "oklch(0.96 0.04 250)",
              letterSpacing: "-0.02em",
              lineHeight: 1.1,
              marginBottom: 14,
              textShadow: "0 2px 20px rgba(0,0,0,0.5)",
            }}
            data-ocid="mission-start.title"
          >
            {mission.title}
          </h1>

          {/* Mission objective */}
          <p
            style={{
              fontSize: 17,
              color: "oklch(0.72 0.06 250)",
              marginBottom: 28,
              lineHeight: 1.5,
            }}
          >
            {mission.description}
          </p>

          {/* Details row */}
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 20,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.10)",
                borderRadius: 10,
                padding: "8px 16px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: "oklch(0.50 0 0)",
                  textTransform: "uppercase",
                  letterSpacing: "0.10em",
                  marginBottom: 2,
                }}
              >
                Time Limit
              </div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  fontFamily: "monospace",
                  color: "oklch(0.78 0.20 70)",
                }}
              >
                {Math.floor(mission.timeLimit / 60)}:
                {String(mission.timeLimit % 60).padStart(2, "0")}
              </div>
            </div>
            <div
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.10)",
                borderRadius: 10,
                padding: "8px 16px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: "oklch(0.50 0 0)",
                  textTransform: "uppercase",
                  letterSpacing: "0.10em",
                  marginBottom: 2,
                }}
              >
                Finish Line
              </div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  fontFamily: "monospace",
                  color: "oklch(0.72 0.18 145)",
                }}
              >
                Z = {mission.endpoint}m
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 28,
              fontSize: 12,
              color: "oklch(0.38 0 0)",
              letterSpacing: "0.08em",
            }}
          >
            Get ready…
          </div>
        </div>
      )}

      {phase === "countdown" && count > 0 && (
        <div
          key={count}
          style={{
            fontSize: 140,
            fontWeight: 900,
            fontFamily: "monospace",
            color: "oklch(0.96 0.04 250)",
            lineHeight: 1,
            textShadow: "0 0 40px oklch(0.70 0.20 168 / 0.6)",
            animation: "countPop 0.9s ease-out forwards",
          }}
          data-ocid="mission-start.countdown"
        >
          {count}
        </div>
      )}

      {phase === "go" && (
        <div
          style={{
            fontSize: 100,
            fontWeight: 900,
            letterSpacing: "0.08em",
            color: "oklch(0.75 0.22 145)",
            lineHeight: 1,
            textShadow: "0 0 50px oklch(0.72 0.18 145 / 0.7)",
            animation: "goFlash 0.8s ease-out forwards",
          }}
          data-ocid="mission-start.go"
        >
          GO!
        </div>
      )}

      <style>{`
        @keyframes missionIn {
          from { opacity: 0; transform: scale(0.88) translateY(20px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes countPop {
          0%   { opacity: 0; transform: scale(1.6); }
          20%  { opacity: 1; transform: scale(1); }
          80%  { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.7); }
        }
        @keyframes goFlash {
          0%   { opacity: 0; transform: scale(0.6); }
          30%  { opacity: 1; transform: scale(1.15); }
          60%  { transform: scale(1); }
          100% { opacity: 0; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
