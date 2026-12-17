import type { AreaId, DefenseId, UpgradeId } from '../config/balance';

/**
 * The shape of everything we save between play sessions.
 *
 * `version` lets us migrate old saves if this shape changes in a way that
 * can't be handled by simply filling in defaults (see SaveManager.init).
 */
export interface SaveData {
  version: 2;
  /** Permanent currency, spent in the shop. */
  trash: number;
  /** Premium currency (bought, or earned from ads). */
  marshmallows: number;
  /** Bought the "No Ads" pack: no more interstitials between games. */
  noAds: boolean;
  /** Store ad limit: which day (YYYY-MM-DD) and how many were watched that day. */
  storeAdDay: string;
  storeAdsWatched: number;
  /** Highest wave reached (in any area). */
  bestWave: number;
  /** Highest wave reached in each area (unlocks the next area). */
  bestWaveByArea: Record<AreaId, number>;
  /** The area picked on the main menu. */
  area: AreaId;
  /** Most raccoons bonked in a single run. */
  bestBonks: number;
  /** Total runs finished (drives "interstitial every Nth game over"). */
  gamesPlayed: number;
  /** Level of each permanent upgrade (0 = not bought). */
  upgrades: Record<UpgradeId, number>;
  /** Level of each defense (0 = not built). */
  defenses: Record<DefenseId, number>;
  settings: {
    sound: boolean;
    music: boolean;
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    trash: 0,
    marshmallows: 0,
    noAds: false,
    storeAdDay: '',
    storeAdsWatched: 0,
    bestWave: 0,
    bestWaveByArea: { backyard: 0, parkingLot: 0, campground: 0 },
    area: 'backyard',
    bestBonks: 0,
    gamesPlayed: 0,
    upgrades: { canTier: 0, maxHealth: 0, bonkPower: 0, trashMagnet: 0, lockingLid: 0 },
    defenses: { slingshot: 0, sprinkler: 0, guardDog: 0, fence: 0, electrify: 0 },
    settings: { sound: true, music: true },
  };
}
