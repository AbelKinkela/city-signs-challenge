import { create } from "zustand";
import type { ProgressionState, StarRating } from "../types/game";

const STORAGE_KEY = "city-signs-progression";

interface StoredProgression extends ProgressionState {
  starRatings?: Record<number, StarRating>;
}

const DEFAULT_STATE: ProgressionState = {
  unlockedCities: [1],
  bestScores: {},
  currentCity: 1,
};

function loadFromStorage(): StoredProgression {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, starRatings: {} };
    const parsed = JSON.parse(raw) as Partial<StoredProgression>;
    const unlockedCities: number[] = Array.isArray(parsed.unlockedCities)
      ? parsed.unlockedCities
      : [1];
    if (!unlockedCities.includes(1)) unlockedCities.unshift(1);
    return {
      unlockedCities,
      bestScores:
        parsed.bestScores && typeof parsed.bestScores === "object"
          ? (parsed.bestScores as Record<number, number>)
          : {},
      currentCity:
        typeof parsed.currentCity === "number" ? parsed.currentCity : 1,
      starRatings:
        parsed.starRatings && typeof parsed.starRatings === "object"
          ? (parsed.starRatings as Record<number, StarRating>)
          : {},
    };
  } catch {
    return { ...DEFAULT_STATE, starRatings: {} };
  }
}

function saveToStorage(state: StoredProgression): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage may be unavailable
  }
}

interface ProgressionStore extends ProgressionState {
  /** Current app screen */
  screen: "menu" | "game" | "tutorial";
  /** Star ratings per city (1–3) */
  starRatings: Record<number, StarRating>;

  unlockCity: (id: number) => void;
  saveBestScore: (cityId: number, score: number) => void;
  setCurrentCity: (id: number) => void;
  resetProgress: () => void;

  /** Navigate to game screen */
  startGame: () => void;
  /** Return to level select */
  returnToMenu: () => void;
  /** Show tutorial screen */
  showTutorial: () => void;
  /**
   * After a level ends: save best score, unlock next city if score meets
   * threshold.
   */
  tryUnlock: (cityId: number, score: number, unlockThreshold: number) => void;
  /** Save a star rating for a city (keeps best rating) */
  saveStar: (cityId: number, rating: StarRating) => void;
  /** Get the saved star rating for a city (undefined if not yet rated) */
  getStars: (cityId: number) => StarRating | undefined;
}

export const useProgressionStore = create<ProgressionStore>((set, get) => {
  const initial = loadFromStorage();

  return {
    ...initial,
    screen: "menu",
    starRatings: initial.starRatings ?? {},

    startGame: () => set({ screen: "game" }),

    returnToMenu: () => set({ screen: "menu" }),

    showTutorial: () => set({ screen: "tutorial" }),

    unlockCity: (id) => {
      const { unlockedCities } = get();
      if (unlockedCities.includes(id)) return;
      const next = [...unlockedCities, id];
      const patch: Partial<ProgressionState> = { unlockedCities: next };
      set(patch);
      saveToStorage({ ...get(), ...patch });
    },

    saveBestScore: (cityId, score) => {
      const { bestScores } = get();
      const current = bestScores[cityId] ?? 0;
      if (score <= current) return;
      const next = { ...bestScores, [cityId]: score };
      const patch: Partial<ProgressionState> = { bestScores: next };
      set(patch);
      saveToStorage({ ...get(), ...patch });
    },

    setCurrentCity: (id) => {
      const patch: Partial<ProgressionState> = { currentCity: id };
      set(patch);
      saveToStorage({ ...get(), ...patch });
    },

    resetProgress: () => {
      const fresh: StoredProgression = { ...DEFAULT_STATE, starRatings: {} };
      set({ ...fresh, starRatings: {} });
      saveToStorage(fresh);
    },

    tryUnlock: (cityId, score, unlockThreshold) => {
      // Always save best score first
      get().saveBestScore(cityId, score);
      if (unlockThreshold <= 0) return;
      if (score < unlockThreshold) return;
      get().unlockCity(cityId + 1);
    },

    saveStar: (cityId, rating) => {
      const { starRatings } = get();
      const existing = starRatings[cityId];
      // Only upgrade, never downgrade
      if (existing !== undefined && existing >= rating) return;
      const next: Record<number, StarRating> = {
        ...starRatings,
        [cityId]: rating,
      };
      set({ starRatings: next });
      saveToStorage({ ...get(), starRatings: next });
    },

    getStars: (cityId) => {
      return get().starRatings[cityId];
    },
  };
});
