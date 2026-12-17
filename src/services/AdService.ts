/**
 * Every ad in the game goes through this interface.
 *
 * Right now `ConsoleAdService` just logs and pretends the ad was watched.
 * Later, write e.g. `AdMobAdService implements AdService` (using the
 * @capacitor-community/admob plugin) and swap it in at the bottom of this file.
 * Game code never imports an ad SDK directly.
 */

/** Rewarded ads: the player chooses to watch and gets something for it. */
export type RewardedPlacement = 'revive' | 'double_wave_trash' | 'wave_marshmallows' | 'store_marshmallows';

/** Interstitials: full-screen ads between screens (never during gameplay!). */
export type InterstitialPlacement = 'game_over';

export interface AdService {
  /** Called once at startup. */
  init(): Promise<void>;
  /** Resolves `true` if the player watched to the end and should get the reward. */
  showRewardedAd(placement: RewardedPlacement): Promise<boolean>;
  /** Resolves when the ad is closed (or immediately if none was available). */
  showInterstitial(placement: InterstitialPlacement): Promise<void>;
}

/** Stub used during development: no real ads, just console logs. */
class ConsoleAdService implements AdService {
  async init(): Promise<void> {
    console.log('[Ads] ConsoleAdService ready (no real ads)');
  }

  async showRewardedAd(placement: RewardedPlacement): Promise<boolean> {
    console.log(`[Ads] showRewardedAd("${placement}"): pretending the player watched it`);
    await wait(500);
    return true;
  }

  async showInterstitial(placement: InterstitialPlacement): Promise<void> {
    console.log(`[Ads] showInterstitial("${placement}")`);
    await wait(300);
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const Ads: AdService = new ConsoleAdService();
