import { BALANCE, type DefenseId, type ShopItemId } from '../config/balance';
import { SaveManager } from '../services/SaveManager';
import { Prestige } from './Prestige';

/** True if this shop item is a defense (rather than a can upgrade). */
export function isDefense(id: ShopItemId): id is DefenseId {
  return id in BALANCE.defenses;
}

/** Shared shop fields of any item (icon, name, prices, max level). */
function itemConfig(id: ShopItemId) {
  return isDefense(id) ? BALANCE.defenses[id] : BALANCE.upgrades[id];
}

/** Per-level stats of each defense. Level 1 = just built. */
export interface SlingshotStats {
  fireIntervalMs: number;
  range: number;
}
export interface SprinklerStats {
  intervalMs: number;
  radius: number;
  push: number;
}
export interface GuardDogStats {
  speed: number;
  restMs: number;
}
export interface FenceStats {
  radius: number;
  durability: number;
  regenMs: number;
  push: number;
  /** 0 = not electrified, otherwise the chance (0-1) that a bounce also zaps. */
  zapChance: number;
}

/** One entry of BALANCE.canTiers. */
export type CanTier = (typeof BALANCE.canTiers)[number];

/**
 * Everything about shop items (can upgrades *and* defenses): current levels,
 * prices, buying, and what each level actually *does* in game terms.
 *
 * Game code asks this module for the numbers ("what's the bonk radius?",
 * "how fast does the slingshot fire?") instead of reading levels itself,
 * so all the formulas live in one place.
 */
export const Upgrades = {
  level(id: ShopItemId): number {
    const save = SaveManager.data;
    return (isDefense(id) ? save.defenses[id] : save.upgrades[id]) ?? 0;
  },

  isMaxed(id: ShopItemId): boolean {
    return this.level(id) >= itemConfig(id).maxLevel;
  },

  /**
   * Some items need another one first (Electrify needs a Fence).
   * Returns the required item's name, or null if it can be bought.
   */
  missingRequirement(id: ShopItemId): string | null {
    const c = itemConfig(id);
    if (!('requires' in c)) return null;
    return this.level(c.requires) > 0 ? null : BALANCE.defenses[c.requires].name;
  },

  /** Price of the *next* level (after the Coupon Clipper perk's discount). */
  cost(id: ShopItemId): number {
    const discount = Prestige.priceMultiplier();
    if (id === 'canTier') {
      const next = BALANCE.canTiers[Math.min(this.level(id) + 1, BALANCE.canTiers.length - 1)];
      return Math.round(next.cost * discount);
    }
    const c = itemConfig(id);
    return Math.round(c.baseCost * Math.pow(c.costGrowth, this.level(id)) * discount);
  },

  canAfford(cost: number): boolean {
    return SaveManager.data.trash >= cost;
  },

  /** Tries to buy the next level. Returns true on success. */
  buy(id: ShopItemId): boolean {
    if (this.isMaxed(id) || this.missingRequirement(id)) return false;
    if (!this.spend(this.cost(id))) return false;
    SaveManager.update((d) => {
      if (isDefense(id)) d.defenses[id] = (d.defenses[id] ?? 0) + 1;
      else d.upgrades[id] = (d.upgrades[id] ?? 0) + 1;
    });
    return true;
  },

  /** Takes trash from the wallet. Returns false (and takes nothing) if there isn't enough. */
  spend(cost: number): boolean {
    if (!this.canAfford(cost)) return false;
    SaveManager.update((d) => {
      d.trash -= cost;
    });
    return true;
  },

  // ---------------------------------------------------------------------------
  // Can upgrades: what the current levels mean in game terms
  // ---------------------------------------------------------------------------

  /** The can tier you own right now (Trash Bag, Kitchen Can, ...). */
  canTier(level?: number): CanTier {
    const l = level ?? this.level('canTier');
    return BALANCE.canTiers[Math.min(l, BALANCE.canTiers.length - 1)];
  },

  /** Tier base HP, plus Max Health's percentage bonus on top (and the Tough Can perk). */
  maxHp(): number {
    const bonus = 1 + this.level('maxHealth') * BALANCE.upgrades.maxHealth.perLevel;
    return Math.round(this.canTier().baseHp * bonus * Prestige.hpMultiplier());
  },

  /** Extra tap reach in px around each raccoon (plus the Strong Arms perk). */
  bonkRadius(): number {
    return BALANCE.bonk.baseRadius + this.level('bonkPower') * BALANCE.upgrades.bonkPower.perLevel + Prestige.extraBonkRadius();
  },

  /** Multiply trash rewards by this (1 = no bonus). Trash Magnet and Lucky Finds stack. */
  trashMultiplier(): number {
    return (1 + this.level('trashMagnet') * BALANCE.upgrades.trashMagnet.perLevel) * Prestige.trashMultiplier();
  },

  /** Multiply incoming damage by this (1 = full damage). */
  damageMultiplier(): number {
    return Math.max(0.1, 1 - this.level('lockingLid') * BALANCE.upgrades.lockingLid.perLevel);
  },

  // ---------------------------------------------------------------------------
  // Defense stats
  // ---------------------------------------------------------------------------

  slingshotStats(level: number): SlingshotStats {
    const c = BALANCE.defenses.slingshot;
    const l = Math.max(0, level - 1);
    return {
      fireIntervalMs: (c.fireIntervalMs * Math.pow(c.fireIntervalMultPerLevel, l)) / Prestige.defenseSpeed(),
      range: c.range + c.rangePerLevel * l,
    };
  },

  sprinklerStats(level: number): SprinklerStats {
    const c = BALANCE.defenses.sprinkler;
    const l = Math.max(0, level - 1);
    return {
      intervalMs: (c.intervalMs * Math.pow(c.intervalMultPerLevel, l)) / Prestige.defenseSpeed(),
      radius: c.radius + c.radiusPerLevel * l,
      push: c.push + c.pushPerLevel * l,
    };
  },

  guardDogStats(level: number): GuardDogStats {
    const c = BALANCE.defenses.guardDog;
    const l = Math.max(0, level - 1);
    return {
      speed: c.speed + c.speedPerLevel * l,
      restMs: (c.restMs * Math.pow(c.restMultPerLevel, l)) / Prestige.defenseSpeed(),
    };
  },

  fenceStats(level: number): FenceStats {
    const c = BALANCE.defenses.fence;
    const l = Math.max(0, level - 1);
    const zapLevel = this.level('electrify');
    return {
      radius: c.radius,
      durability: c.durability + c.durabilityPerLevel * l,
      regenMs: (c.regenMs * Math.pow(c.regenMultPerLevel, l)) / Prestige.defenseSpeed(),
      push: c.push + c.pushPerLevel * l,
      zapChance: zapLevel > 0 ? this.zapChance(zapLevel) : 0,
    };
  },

  zapChance(electrifyLevel: number): number {
    const z = BALANCE.defenses.electrify;
    return Math.min(1, z.zapChance + z.zapChancePerLevel * Math.max(0, electrifyLevel - 1));
  },

  // ---------------------------------------------------------------------------
  // Shop text
  // ---------------------------------------------------------------------------

  /** The number part of an item's effect at a given level, e.g. "+40", "-12%" or "1.3s". */
  effectValue(id: ShopItemId, level: number): string {
    const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
    switch (id) {
      case 'canTier':
        return `${this.canTier(level).baseHp}`;
      case 'maxHealth':
        return `+${Math.round(level * BALANCE.upgrades.maxHealth.perLevel * 100)}%`;
      case 'bonkPower':
        return `+${level * BALANCE.upgrades.bonkPower.perLevel}`;
      case 'trashMagnet':
        return `+${Math.round(level * BALANCE.upgrades.trashMagnet.perLevel * 100)}%`;
      case 'lockingLid':
        return `-${Math.round(level * BALANCE.upgrades.lockingLid.perLevel * 100)}%`;
      case 'slingshot':
        return secs(this.slingshotStats(level).fireIntervalMs);
      case 'sprinkler':
        return secs(this.sprinklerStats(level).intervalMs);
      case 'guardDog':
        return secs(this.guardDogStats(level).restMs);
      case 'fence':
        return `${this.fenceStats(level).durability}`;
      case 'electrify':
        return `${Math.round(this.zapChance(level) * 100)}%`;
    }
  },

  /** The unit that goes after effectValue, e.g. " HP". */
  effectUnit(id: ShopItemId): string {
    switch (id) {
      case 'canTier':
        return ' base HP';
      case 'maxHealth':
        return ' HP';
      case 'bonkPower':
        return 'px';
      case 'trashMagnet':
        return ' trash';
      case 'lockingLid':
        return ' damage';
      case 'slingshot':
        return ' reload';
      case 'sprinkler':
        return ' per spray';
      case 'guardDog':
        return ' rest';
      case 'fence':
        return ' bounces';
      case 'electrify':
        return ' zap chance';
    }
  },

  // ---------------------------------------------------------------------------
  // Repair (between waves only; not a permanent upgrade)
  // ---------------------------------------------------------------------------

  /** Price of a repair, given how many were already bought this run. */
  repairCost(boughtThisRun: number): number {
    const r = BALANCE.repair;
    return Math.round(r.baseCost * Math.pow(r.costGrowthPerUse, boughtThisRun) * Prestige.priceMultiplier());
  },

  repairAmount(maxHp: number): number {
    return Math.round(maxHp * BALANCE.repair.healFraction);
  },
};
