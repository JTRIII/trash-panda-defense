import type { AreaId, DefenseId, PerkId, RaccoonKind, UpgradeId } from '../config/balance';

/** What a daily quest asks for. See Dailies.ts for the list. */
export type QuestType = 'bonk' | 'bonkKind' | 'waves' | 'reachWave' | 'boss' | 'trash' | 'noDamage' | 'catchBandit' | 'areaWaves';

export interface QuestState {
  type: QuestType;
  /** Extra detail: which raccoon (bonkKind) or which area (areaWaves). */
  kind?: RaccoonKind;
  area?: AreaId;
  target: number;
  progress: number;
  claimed: boolean;
}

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

  // --- Prestige ("Move House") ---
  /** Golden Bottle Caps: kept forever, spent on perks. */
  goldenCaps: number;
  /** Which house you're on (starts at 1, +1 each move). */
  houseNumber: number;
  /** Best "house wave" (wave + area difficulty) since the last move. Decides the caps for moving. */
  houseBest: number;
  /** Level of each perk (kept forever). */
  perks: Record<PerkId, number>;

  // --- Dailies ---
  daily: {
    /** Day (YYYY-MM-DD) the streak reward was last claimed. */
    lastClaimDay: string;
    /** Streak length including the last claim (1 = claimed one day in a row). */
    streak: number;
    /** Day the current quests are for. New day = new quests. */
    questDay: string;
    quests: QuestState[];
    /** Claimed the "all 3 done" bonus today. */
    bonusClaimed: boolean;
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
    goldenCaps: 0,
    houseNumber: 1,
    houseBest: 0,
    perks: { luckyFinds: 0, toughCan: 0, strongArms: 0, goodBoy: 0, coupons: 0, nestEgg: 0 },
    daily: { lastClaimDay: '', streak: 0, questDay: '', quests: [], bonusClaimed: false },
  };
}
