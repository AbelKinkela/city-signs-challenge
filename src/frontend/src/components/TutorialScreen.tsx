import { useCallback, useEffect } from "react";
import { useProgressionStore } from "../store/progressionStore";

const TUTORIAL_KEY = "tutorialCompleted";

const controls = [
  { keys: ["W", "S"], action: "Accelerate / Brake" },
  { keys: ["A", "D"], action: "Steer Left / Right" },
  { keys: ["P"], action: "Pause game" },
  { keys: ["M"], action: "Mute audio" },
];

export default function TutorialScreen() {
  const setScreen = useProgressionStore((s) => s.returnToMenu);

  const dismiss = useCallback(() => {
    localStorage.setItem(TUTORIAL_KEY, "1");
    setScreen();
  }, [setScreen]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [dismiss]);

  return (
    <div
      className="w-screen h-screen flex flex-col items-center justify-center bg-background animate-fade-in"
      data-ocid="tutorial.page"
      style={{ animation: "tutorialFadeIn 400ms ease-out forwards" }}
    >
      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-8 px-6 max-w-lg w-full">
        {/* Title */}
        <div className="text-center">
          <h1 className="text-5xl font-display font-bold text-foreground tracking-tight leading-none mb-2">
            City Signs
            <span className="text-accent"> Challenge</span>
          </h1>
          <p className="text-muted-foreground text-lg font-body">
            Learn to drive smart
          </p>
        </div>

        {/* Controls */}
        <div
          className="w-full bg-card border border-border rounded-xl p-6"
          data-ocid="tutorial.controls_section"
        >
          <h2 className="text-xs font-mono font-semibold text-muted-foreground uppercase tracking-widest mb-4">
            Controls
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {controls.map(({ keys, action }) => (
              <div key={action} className="flex items-center justify-between">
                <div className="flex gap-2">
                  {keys.map((k) => (
                    <kbd
                      key={k}
                      className="inline-flex items-center justify-center min-w-[2rem] h-8 px-2 rounded-md bg-muted border border-border text-foreground text-sm font-mono font-semibold shadow-sm"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
                <span className="text-foreground text-sm font-body">
                  {action}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Mission tip */}
        <div
          className="w-full flex items-start gap-3 bg-accent/10 border border-accent/30 rounded-xl p-4"
          data-ocid="tutorial.mission_tip"
        >
          <span className="text-accent text-xl mt-0.5" aria-hidden="true">
            ★
          </span>
          <p className="text-foreground text-sm font-body leading-relaxed">
            Follow road signs, avoid violations, and complete missions to earn
            stars.
          </p>
        </div>

        {/* CTA */}
        <button
          type="button"
          onClick={dismiss}
          data-ocid="tutorial.start_button"
          className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-display font-semibold text-lg tracking-wide transition-all duration-200 hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Start Driving
        </button>

        <p className="text-muted-foreground text-xs font-mono">
          Press <span className="text-foreground">Enter</span> or{" "}
          <span className="text-foreground">Space</span> to continue
        </p>
      </div>

      <style>{`
        @keyframes tutorialFadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
