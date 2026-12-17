import { createDefaultSave, type SaveData } from '../types/SaveData';

/**
 * Where saves physically live. Today it's the browser's localStorage.
 * When you wrap the game with Capacitor, write a `CapacitorPreferencesBackend`
 * that implements this same interface (Preferences.get / set / remove) and pass
 * it in at the bottom of this file. Nothing else in the game has to change.
 *
 * The methods are async because Capacitor Preferences is async.
 */
export interface StorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

class LocalStorageBackend implements StorageBackend {
  async getItem(key: string): Promise<string | null> {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null; // e.g. storage disabled in private browsing
    }
  }
  async setItem(key: string, value: string): Promise<void> {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      console.warn('[SaveManager] could not write save', err);
    }
  }
  async removeItem(key: string): Promise<void> {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

const SAVE_KEY = 'trash-panda-defense/save';

/**
 * Loads the save once at startup, keeps it in memory, and writes it back
 * whenever you call `update()`. Game code reads `SaveManager.data` freely
 * (it's synchronous and fast) and only changes it through `update()`.
 */
class SaveManagerImpl {
  private current: SaveData = createDefaultSave();

  constructor(private backend: StorageBackend) {}

  /** Call once before the first scene that needs save data (PreloadScene does this). */
  async init(): Promise<void> {
    const raw = await this.backend.getItem(SAVE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      // Merge over defaults so fields added in newer versions get sensible values.
      const defaults = createDefaultSave();
      this.current = {
        ...defaults,
        ...parsed,
        settings: { ...defaults.settings, ...parsed.settings },
        upgrades: { ...defaults.upgrades, ...parsed.upgrades },
        defenses: { ...defaults.defenses, ...parsed.defenses },
        perks: { ...defaults.perks, ...parsed.perks },
        daily: { ...defaults.daily, ...parsed.daily },
        bestWaveByArea: {
          ...defaults.bestWaveByArea,
          // Saves from before areas existed: their best wave was in the Backyard.
          backyard: parsed.bestWave ?? 0,
          ...parsed.bestWaveByArea,
        },
        version: 2,
      };
      if ((parsed.version ?? 1) < 2) this.migrateFromV1();
    } catch (err) {
      console.warn('[SaveManager] save was corrupt, starting fresh', err);
    }
  }

  /**
   * Version 1 → 2: the can went from 4 tiers to 9 (new bags and cans in between),
   * and Max Health became a percentage with 10 levels.
   * Keep the can the player had: Trash Bag → Trash Bag, Kitchen Can → Kitchen Can, etc.
   */
  private migrateFromV1(): void {
    const OLD_TO_NEW_TIER = [1, 3, 5, 7];
    const u = this.current.upgrades;
    u.canTier = OLD_TO_NEW_TIER[Math.min(u.canTier, 3)] ?? 1;
    u.maxHealth = Math.min(u.maxHealth, 10);
    void this.persist();
  }

  /** Read-only view of the save. Use `update()` to change it. */
  get data(): Readonly<SaveData> {
    return this.current;
  }

  /**
   * Change the save and write it to storage.
   * Example: `SaveManager.update(d => { d.trash += 5; });`
   *
   * Pass `persist = false` for changes that happen very often (like quest
   * progress on every bonk): they stay in memory and get written by the next
   * normal update() (wave clear, game over, shop purchase...).
   */
  update(mutate: (data: SaveData) => void, persist = true): void {
    mutate(this.current);
    if (persist) void this.persist();
  }

  /** Wipe all progress (Settings → Reset progress). Sound/music choices are kept. */
  async reset(): Promise<void> {
    const settings = { ...this.current.settings };
    this.current = createDefaultSave();
    this.current.settings = settings;
    await this.persist();
  }

  private persist(): Promise<void> {
    return this.backend.setItem(SAVE_KEY, JSON.stringify(this.current));
  }
}

export const SaveManager = new SaveManagerImpl(new LocalStorageBackend());
