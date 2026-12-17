import { BALANCE, type AreaId, type PerkId } from '../config/balance';
import { SaveManager } from '../services/SaveManager';
import { createDefaultSave } from '../types/SaveData';
import { Areas } from './Areas';

const P = BALANCE.prestige;

/**
 * Prestige, a.k.a. "Move House".
 *
 * The loop: play until upgrades get expensive and waves get hard, then move to
 * a new house. Trash, upgrades and defenses reset to zero, but you earn Golden
 * Bottle Caps based on how far you got. Caps buy perks that are kept forever,
 * so every house goes faster and further than the last.
 *
 * Perk effects are read by Upgrades.ts (trash, HP, reach, prices, defenses).
 */
export const Prestige = {
  caps(): number {
    return SaveManager.data.goldenCaps;
  },

  addCaps(amount: number): void {
    SaveManager.update((d) => {
      d.goldenCaps += amount;
    });
  },

  houseNumber(): number {
    return SaveManager.data.houseNumber;
  },

  /** Best "house wave" since the last move (wave + area difficulty). */
  houseBest(): number {
    return SaveManager.data.houseBest;
  },

  /** Remember how far you got in this house. Harder areas count for more. */
  recordWave(area: AreaId, wave: number): void {
    const houseWave = wave + Areas.get(area).difficulty;
    if (houseWave <= SaveManager.data.houseBest) return;
    SaveManager.update((d) => {
      d.houseBest = houseWave;
    });
  },

  /** Caps you'd get for moving with a given house wave (0 if it's too low to move). */
  capsFor(houseWave: number): number {
    if (houseWave < P.minHouseWave) return 0;
    return Math.floor((houseWave * houseWave) / P.capsDivisor);
  },

  canMove(): boolean {
    return this.houseBest() >= P.minHouseWave;
  },

  /**
   * Move House: bank the caps, reset trash/upgrades/defenses, start house N+1.
   * Kept: caps, perks, marshmallows, No Ads, unlocked areas and records, dailies, settings.
   * Returns the caps earned (0 = not allowed yet).
   */
  moveHouse(): number {
    if (!this.canMove()) return 0;
    const earned = this.capsFor(this.houseBest());
    const fresh = createDefaultSave();
    SaveManager.update((d) => {
      d.goldenCaps += earned;
      d.houseNumber += 1;
      d.houseBest = 0;
      d.upgrades = fresh.upgrades;
      d.defenses = fresh.defenses;
      d.trash = this.nestEgg();
    });
    return earned;
  },

  // ---------------------------------------------------------------------------
  // Perks
  // ---------------------------------------------------------------------------

  perkLevel(id: PerkId): number {
    return SaveManager.data.perks[id] ?? 0;
  },

  isPerkMaxed(id: PerkId): boolean {
    return this.perkLevel(id) >= P.perks[id].maxLevel;
  },

  perkCost(id: PerkId): number {
    const c = P.perks[id];
    return Math.round(c.baseCost * Math.pow(c.costGrowth, this.perkLevel(id)));
  },

  buyPerk(id: PerkId): boolean {
    if (this.isPerkMaxed(id)) return false;
    const cost = this.perkCost(id);
    if (this.caps() < cost) return false;
    SaveManager.update((d) => {
      d.goldenCaps -= cost;
      d.perks[id] = (d.perks[id] ?? 0) + 1;
    });
    return true;
  },

  /** What a perk does at a level, for the shop row, e.g. "+40% trash". */
  perkEffect(id: PerkId, level: number): string {
    const per = P.perks[id].perLevel;
    switch (id) {
      case 'luckyFinds':
        return `+${Math.round(level * per * 100)}% trash`;
      case 'toughCan':
        return `+${Math.round(level * per * 100)}% can HP`;
      case 'strongArms':
        return `+${level * per}px tap reach`;
      case 'goodBoy':
        return `+${Math.round(level * per * 100)}% defense speed`;
      case 'coupons':
        return `-${Math.round(level * per * 100)}% shop prices`;
      case 'nestEgg':
        return `${this.nestEgg(level)} trash per new house`;
    }
  },

  // Numbers other systems multiply by (all 1 / 0 with no perks):

  trashMultiplier(): number {
    return 1 + this.perkLevel('luckyFinds') * P.perks.luckyFinds.perLevel;
  },
  hpMultiplier(): number {
    return 1 + this.perkLevel('toughCan') * P.perks.toughCan.perLevel;
  },
  extraBonkRadius(): number {
    return this.perkLevel('strongArms') * P.perks.strongArms.perLevel;
  },
  /** Defense timers are divided by this (bigger = faster). */
  defenseSpeed(): number {
    return 1 + this.perkLevel('goodBoy') * P.perks.goodBoy.perLevel;
  },
  priceMultiplier(): number {
    return 1 - this.perkLevel('coupons') * P.perks.coupons.perLevel;
  },
  /** Trash you start each new house with: 250, 1000, 2250, ... (grows with level²). */
  nestEgg(level?: number): number {
    const l = level ?? this.perkLevel('nestEgg');
    return P.perks.nestEgg.perLevel * l * l;
  },
};
