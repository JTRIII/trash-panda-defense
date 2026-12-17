import { AREAS, type AreaDef, type AreaId } from '../config/balance';
import { SaveManager } from '../services/SaveManager';
import { Prestige } from './Prestige';

/**
 * Everything about areas (Backyard, Parking Lot, …): which one is picked,
 * which are unlocked, and recording progress. The area numbers live in
 * AREAS in balance.ts.
 */
export const Areas = {
  all(): readonly AreaDef[] {
    return AREAS;
  },

  get(id: AreaId): AreaDef {
    return AREAS.find((a) => a.id === id) ?? AREAS[0];
  },

  /** The area picked on the main menu (falls back to the first one if it's somehow locked). */
  current(): AreaDef {
    const picked = this.get(SaveManager.data.area);
    return this.isUnlocked(picked.id) ? picked : AREAS[0];
  },

  select(id: AreaId): void {
    if (!this.isUnlocked(id)) return;
    SaveManager.update((d) => {
      d.area = id;
    });
  },

  best(id: AreaId): number {
    return SaveManager.data.bestWaveByArea[id] ?? 0;
  },

  isUnlocked(id: AreaId): boolean {
    const area = this.get(id);
    if (!area.unlock) return true;
    // "Beat wave 10" = reached wave 11 or later.
    return this.best(area.unlock.area) > area.unlock.beatWave;
  },

  /** e.g. "Beat wave 10 in the Backyard", or null if it's already open. */
  requirementText(id: AreaId): string | null {
    const area = this.get(id);
    if (!area.unlock || this.isUnlocked(id)) return null;
    return `Beat wave ${area.unlock.beatWave} in ${this.get(area.unlock.area).name}`;
  },

  /**
   * Save the wave reached in an area (at game over or quit).
   * Returns the names of any areas this just unlocked, so the game can celebrate.
   */
  recordWave(id: AreaId, wave: number): string[] {
    const lockedBefore = AREAS.filter((a) => !this.isUnlocked(a.id));
    SaveManager.update((d) => {
      d.bestWave = Math.max(d.bestWave, wave);
      d.bestWaveByArea[id] = Math.max(d.bestWaveByArea[id] ?? 0, wave);
    });
    Prestige.recordWave(id, wave);
    return lockedBefore.filter((a) => this.isUnlocked(a.id)).map((a) => a.name);
  },
};
