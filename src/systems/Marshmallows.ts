import { BALANCE } from '../config/balance';
import { Ads } from '../services/AdService';
import { PRODUCTS, Purchases, type ProductId } from '../services/PurchaseService';
import { SaveManager } from '../services/SaveManager';

const M = BALANCE.marshmallows;

/** Today's date as YYYY-MM-DD in the player's own time zone (for the daily ad limit). */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Everything about marshmallows (the premium currency): balance, spending,
 * buying packs, and the ad rewards. Numbers live in BALANCE.marshmallows,
 * products in PurchaseService.
 */
export const Marshmallows = {
  balance(): number {
    return SaveManager.data.marshmallows;
  },

  canAfford(amount: number): boolean {
    return this.balance() >= amount;
  },

  add(amount: number): void {
    SaveManager.update((d) => {
      d.marshmallows += amount;
    });
  },

  /** Returns false (and spends nothing) if you can't afford it. */
  spend(amount: number): boolean {
    if (!this.canAfford(amount)) return false;
    SaveManager.update((d) => {
      d.marshmallows -= amount;
    });
    return true;
  },

  /** Price of the next "new trash bag" revive, given how many were used this run. */
  reviveCost(usedThisRun: number): number {
    return M.reviveCost * Math.pow(M.reviveCostGrowth, usedThisRun);
  },

  /** Is this wave's between-wave ad offer a marshmallow one (instead of double trash)? */
  isMarshmallowWave(wave: number): boolean {
    return wave % M.waveAdEvery === 0;
  },

  // ---------------------------------------------------------------------------
  // Real-money purchases
  // ---------------------------------------------------------------------------

  /** Buy a product through the store, then hand over what it gives. Resolves true on success. */
  async buy(id: ProductId): Promise<boolean> {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product || (id === 'no_ads' && SaveManager.data.noAds)) return false;
    const paid = await Purchases.purchase(id);
    if (!paid) return false;
    this.grant(id);
    return true;
  },

  /** Give the goods for a product (also used by "restore purchases"). */
  grant(id: ProductId): void {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return;
    SaveManager.update((d) => {
      d.marshmallows += product.marshmallows;
      if (id === 'no_ads') d.noAds = true;
    });
  },

  /** Re-grant permanent purchases (No Ads). Returns how many were restored. */
  async restore(): Promise<number> {
    const owned = await Purchases.restore();
    for (const id of owned) {
      const product = PRODUCTS.find((p) => p.id === id);
      if (product?.permanent) this.grant(id);
    }
    return owned.length;
  },

  // ---------------------------------------------------------------------------
  // Free marshmallows from ads (store button, limited per day)
  // ---------------------------------------------------------------------------

  storeAdsLeft(): number {
    const d = SaveManager.data;
    const watched = d.storeAdDay === today() ? d.storeAdsWatched : 0;
    return Math.max(0, M.storeAdsPerDay - watched);
  },

  /** Watch an ad for free marshmallows. Resolves to the amount given (0 if none). */
  async watchStoreAd(): Promise<number> {
    if (this.storeAdsLeft() <= 0) return 0;
    const watched = await Ads.showRewardedAd('store_marshmallows');
    if (!watched) return 0;
    const day = today();
    SaveManager.update((d) => {
      if (d.storeAdDay !== day) {
        d.storeAdDay = day;
        d.storeAdsWatched = 0;
      }
      d.storeAdsWatched += 1;
      d.marshmallows += M.storeAdReward;
    });
    return M.storeAdReward;
  },

  /** Trade marshmallows for trash (store "crates"). Returns false if you can't afford it. */
  buyCrate(index: number): boolean {
    const crate = M.crates[index];
    if (!crate || !this.spend(crate.marshmallows)) return false;
    SaveManager.update((d) => {
      d.trash += crate.trash;
    });
    return true;
  },
};
