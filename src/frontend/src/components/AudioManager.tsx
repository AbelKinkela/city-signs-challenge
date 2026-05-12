/**
 * AudioManager — Web Audio API singleton-based audio system.
 * Lives inside GameScene but outside Canvas (pure DOM/React component).
 * No Three.js AudioListener — uses a module-level AudioContext singleton.
 */
import { useEffect, useRef } from "react";
import { useGameStore } from "../store/gameStore";

// ─── Module-level singleton ────────────────────────────────────────────────
let _ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!_ctx || _ctx.state === "closed") {
    _ctx = new AudioContext({ sampleRate: 44100 });
  }
  return _ctx;
}

// Pre-baked 0.3 s white-noise buffer (created once, reused for brakes)
let _noiseBuffer: AudioBuffer | null = null;
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (_noiseBuffer && _noiseBuffer.sampleRate === ctx.sampleRate) {
    return _noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.3);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  _noiseBuffer = buf;
  return buf;
}

// ─── Props ─────────────────────────────────────────────────────────────────
interface AudioManagerProps {
  /** Current mute state (controlled externally from SpeedHUD) */
  muted: boolean;
  /** Master volume 0-1 (controlled externally from SpeedHUD) */
  volume: number;
}

/**
 * AudioManager: manages all game audio via Web Audio API.
 * Does NOT render any DOM — it's a pure effects component.
 * Control UI lives in SpeedHUD.
 */
export default function AudioManager({ muted, volume }: AudioManagerProps) {
  const speed = useGameStore((s) => s.carState.speed); // m/s
  const gamePhase = useGameStore((s) => s.gamePhase);

  // Node refs — created once, never recreated
  const masterGainRef = useRef<GainNode | null>(null);
  const engineOscRef = useRef<OscillatorNode | null>(null);
  const engineGainRef = useRef<GainNode | null>(null);
  const cityHumOscRef = useRef<OscillatorNode | null>(null);
  const cityHumGainRef = useRef<GainNode | null>(null);
  const trafficNoiseSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const trafficNoiseGainRef = useRef<GainNode | null>(null);
  const lastBrakeSoundRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const isPlayingRef = useRef(false);
  // Stable ref so mount effect can read latest volume without re-running
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  // ── Bootstrap all audio nodes on first mount ───────────────────────────
  useEffect(() => {
    const ctx = getCtx();

    // Resume AudioContext on first user interaction (browser policy)
    const resume = () => {
      if (ctx.state === "suspended") ctx.resume();
    };
    window.addEventListener("keydown", resume, { once: true });

    // ── Master gain ──────────────────────────────────────────────────────
    const master = ctx.createGain();
    master.gain.value = volumeRef.current;
    master.connect(ctx.destination);
    masterGainRef.current = master;

    // ── Engine oscillator (sawtooth, 80-200 Hz) ──────────────────────────
    const engOsc = ctx.createOscillator();
    engOsc.type = "sawtooth";
    engOsc.frequency.value = 80;
    const engGain = ctx.createGain();
    engGain.gain.value = 0; // start silent
    engOsc.connect(engGain);
    engGain.connect(master);
    engOsc.start();
    engineOscRef.current = engOsc;
    engineGainRef.current = engGain;

    // ── City hum (sine 60 Hz) ────────────────────────────────────────────
    const humOsc = ctx.createOscillator();
    humOsc.type = "sine";
    humOsc.frequency.value = 60;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.04;
    humOsc.connect(humGain);
    humGain.connect(master);
    humOsc.start();
    cityHumOscRef.current = humOsc;
    cityHumGainRef.current = humGain;

    // ── Distant traffic noise (bandpass-filtered noise loop) ─────────────
    const noiseBuffer = getNoiseBuffer(ctx);
    const trafficSrc = ctx.createBufferSource();
    trafficSrc.buffer = noiseBuffer;
    trafficSrc.loop = true;
    const bpFilter = ctx.createBiquadFilter();
    bpFilter.type = "bandpass";
    bpFilter.frequency.value = 300;
    bpFilter.Q.value = 0.5;
    const trafficGain = ctx.createGain();
    trafficGain.gain.value = 0.06;
    trafficSrc.connect(bpFilter);
    bpFilter.connect(trafficGain);
    trafficGain.connect(master);
    trafficSrc.start();
    trafficNoiseSourceRef.current = trafficSrc;
    trafficNoiseGainRef.current = trafficGain;

    isPlayingRef.current = true;

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", resume);
      // Stop all oscillators gracefully
      try {
        engOsc.stop();
        humOsc.stop();
        trafficSrc.stop();
      } catch {
        // already stopped
      }
      // Close context only if we own it
      if (_ctx === ctx) {
        ctx.close();
        _ctx = null;
      }
      isPlayingRef.current = false;
    };
    // volume is intentionally excluded — masterGain is updated via its own effect
  }, []);

  // ── Engine frequency update loop (rAF) ────────────────────────────────
  useEffect(() => {
    const engOsc = engineOscRef.current;
    const engGain = engineGainRef.current;
    if (!engOsc || !engGain) return;

    const ctx = getCtx();
    const isEngineActive = gamePhase === "playing" && speed >= 0.5 && !muted;

    if (isEngineActive) {
      // freq = 80 + (speed / 22) * 120, clamped to [80, 200]
      const freq = Math.min(200, 80 + (speed / 22) * 120);
      engOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.1);
      engGain.gain.setTargetAtTime(0.15, ctx.currentTime, 0.05);
    } else {
      engGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    }
  }, [speed, gamePhase, muted]);

  // ── Master volume / mute ───────────────────────────────────────────────
  useEffect(() => {
    const master = masterGainRef.current;
    if (!master) return;
    const ctx = getCtx();
    const targetGain = muted ? 0 : volume;
    master.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.05);
  }, [muted, volume]);

  // ── Brake sound — triggered on 'S' keydown ────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "KeyS" && e.code !== "ArrowDown") return;
      if (e.repeat) return; // only first press

      const master = masterGainRef.current;
      if (!master || muted) return;

      const speedKmh = speed * 3.6;
      if (speedKmh < 5) return;

      const now = performance.now();
      if (now - lastBrakeSoundRef.current < 500) return;
      lastBrakeSoundRef.current = now;

      const ctx = getCtx();
      if (ctx.state === "suspended") return;

      // Create brake sound: filtered white noise with exponential decay
      const noiseBuffer = getNoiseBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const lpFilter = ctx.createBiquadFilter();
      lpFilter.type = "lowpass";
      lpFilter.frequency.value = 800;

      const brakeGain = ctx.createGain();
      brakeGain.gain.setValueAtTime(0.35, ctx.currentTime);
      brakeGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      src.connect(lpFilter);
      lpFilter.connect(brakeGain);
      brakeGain.connect(master);
      src.start();
      src.stop(ctx.currentTime + 0.31);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [speed, muted]);

  // AudioManager renders nothing — control UI is in SpeedHUD
  return null;
}
