/**
 * cities.ts — re-exports from the canonical cityLevels.ts data source.
 * This file exists for backward-compatibility only. Import from cityLevels.ts directly.
 */
export { CITY_CONFIGS as CITIES, type CityConfig } from "./cityLevels";
export { CITY1_SIGNS, CITY2_SIGNS, CITY3_SIGNS } from "./cityLevels";

import type { CityLevel } from "../types/game";
import { CITY_CONFIGS } from "./cityLevels";

/** Map a CityConfig to the CityLevel interface (for game.ts compatibility). */
export function getCityById(id: number): CityLevel | undefined {
  const c = CITY_CONFIGS.find((cfg) => cfg.id === id);
  if (!c) return undefined;
  return {
    id: c.id,
    name: c.name,
    difficulty: c.difficulty,
    trafficCount: c.trafficCount,
    signs: c.signs,
    speedLimit: c.id === 1 ? 60 : c.id === 2 ? 50 : 40,
    maxViolations: c.maxViolations,
    unlockScore: c.unlockThreshold,
  };
}
