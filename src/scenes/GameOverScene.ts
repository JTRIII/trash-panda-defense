import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { BALANCE } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { Ads } from '../services/AdService';
import { PRODUCTS } from '../services/PurchaseService';
import { SaveManager } from '../services/SaveManager';
import { Marshmallows } from '../systems/Marshmallows';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import { IconText } from '../ui/IconText';
import { COLORS, makeText } from '../ui/theme';
import type { GameScene } from './GameScene';

/** What GameScene passes to this scene. */
export interface GameOverData {
  /** The wave the can fell on. */
  wave: number;
  bonks: number;
  trashEarned: number;
  totalTrash: number;
  /** Where this run was played. */
  areaName: string;
  /** Best wave in this area. */
  bestWave: number;
  /** True if `wave` beat the previous best in this area. */
  isNewBest: boolean;
  /** Names of areas this run just unlocked (usually none). */
  unlockedAreas: string[];
  /** False if the ad revive was already used this run. */
  canRevive: boolean;
  /** Marshmallows needed for a "new trash bag" revive. */
  bagReviveCost: number;
}

/**
 * Drawn on top of the paused GameScene, so "Revive" can resume the same run.
 * Any other choice ends the run for good.
 */
export class GameOverScene extends Phaser.Scene {
  private result!: GameOverData;
  /** True while an ad is showing or we're leaving, so double-taps do nothing. */
  private busy = false;

  constructor() {
    super(SCENES.gameOver);
  }

  /** Phaser calls init() with the data passed to scene.launch(). */
  init(data: GameOverData): void {
    this.result = data;
    this.busy = false;
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    const r = this.result;

    // Dim the paused game behind us.
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b140a, 0.85).setOrigin(0);

    makeText(this, cx, 170, 'GAME OVER', 96, COLORS.danger);

    // Stats panel.
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.35);
    panel.fillRoundedRect(cx - 280, 300, 560, 420, 30);

    makeText(this, cx, 365, `Reached wave ${r.wave}`, 52);
    new IconText(this, cx, 440, ICON.raccoon, `Raccoons bonked: ${r.bonks}`, 36);
    new IconText(this, cx, 500, ICON.trash, `Trash earned: +${r.trashEarned}`, 36, COLORS.trash);
    makeText(this, cx, 560, `Total trash: ${r.totalTrash}`, 30, COLORS.muted);
    makeText(this, cx, 608, `Best in ${r.areaName}: wave ${r.bestWave}`, 30, COLORS.muted);

    if (r.unlockedAreas.length > 0) {
      const unlock = makeText(this, cx, 672, `NEW AREA: ${r.unlockedAreas.join(', ')}!`, 38, '#7dff7a');
      this.tweens.add({ targets: unlock, scale: 1.08, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    if (r.isNewBest) {
      const badge = makeText(this, cx, 275, '★ NEW BEST! ★', 44, '#ffe14d').setAngle(-4);
      this.tweens.add({ targets: badge, scale: 1.12, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Two ways to keep going: watch an ad (once per run), or pay marshmallows for a new bag.
    if (r.canRevive) {
      const pct = Math.round(BALANCE.ads.reviveHpFraction * 100);
      new Button(this, cx, 775, `REVIVE (${pct}% HP)`, () => this.revive(), {
        icon: ICON.tv,
        width: 560,
        height: 96,
        fontSize: 38,
        color: COLORS.buttonGood,
        shadowColor: COLORS.buttonGoodShadow,
      });
    }
    new Button(this, cx, 890, `NEW BAG (FULL HP): ${r.bagReviveCost}`, () => this.buyNewBag(), {
      icon: ICON.marshmallow,
      width: 560,
      height: 96,
      fontSize: 34,
      color: 0xe86f9a,
      shadowColor: 0xa8456b,
    });
    makeText(this, cx, 958, `You have ${Marshmallows.balance()} marshmallows`, 22, '#ffd6ea');

    new Button(this, cx, 1040, 'RETRY', () => this.leave(SCENES.game), { width: 560, height: 100, fontSize: 48 });

    const secondary = { width: 270, height: 90, fontSize: 38, color: COLORS.buttonSecondary, shadowColor: COLORS.buttonSecondaryShadow };
    new Button(this, cx - 145, 1165, 'SHOP', () => this.leave(SCENES.shop), secondary);
    new Button(this, cx + 145, 1165, 'MENU', () => this.leave(SCENES.menu), secondary);

    this.cameras.main.fadeIn(250, 0, 0, 0);
  }

  /** Watch a rewarded ad, then pick the run back up. */
  private async revive(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const watched = await Ads.showRewardedAd('revive');
    if (!watched) {
      this.busy = false;
      return;
    }
    this.resumeRun('ad');
  }

  /**
   * "New trash bag": spend marshmallows to keep going at full HP.
   * Not enough? Offer a pack right here, so you don't lose the run.
   */
  private buyNewBag(): void {
    if (this.busy) return;
    const cost = this.result.bagReviveCost;
    if (Marshmallows.spend(cost)) {
      this.resumeRun('bag');
      return;
    }
    // Offer the smallest pack that covers what's missing (or the biggest one).
    const missing = cost - Marshmallows.balance();
    const packs = PRODUCTS.filter((p) => p.marshmallows > 0).sort((a, b) => a.marshmallows - b.marshmallows);
    const pack = packs.find((p) => p.marshmallows >= missing) ?? packs[packs.length - 1];
    new ConfirmDialog(
      this,
      `You need ${missing} more marshmallows.\nGet a ${pack.title} (${pack.marshmallows}) for ${pack.price}?`,
      `BUY ${pack.price}`,
      async () => {
        this.busy = true;
        const bought = await Marshmallows.buy(pack.id);
        this.busy = false;
        if (bought && Marshmallows.spend(cost)) this.resumeRun('bag');
        else if (bought) this.scene.restart(this.result); // still short: redraw with the new balance
      },
      { color: COLORS.buttonGood, shadowColor: COLORS.buttonGoodShadow },
    );
  }

  /** Close this overlay and pick the paused run back up. */
  private resumeRun(kind: 'ad' | 'bag'): void {
    this.busy = true;
    const gameScene = this.scene.get(SCENES.game) as GameScene;
    this.scene.stop();
    this.scene.resume(SCENES.game);
    gameScene.revive(kind);
  }

  /** End the run for good and go somewhere else (maybe via an interstitial ad). */
  private async leave(target: string): Promise<void> {
    if (this.busy) return;
    this.busy = true;

    SaveManager.update((d) => {
      d.gamesPlayed += 1;
    });
    // Interstitials only ever show here, between screens, never mid-game.
    // (Skipped for players who bought No Ads.)
    if (!SaveManager.data.noAds && SaveManager.data.gamesPlayed % BALANCE.ads.interstitialEveryNGameOvers === 0) {
      await Ads.showInterstitial('game_over');
    }

    this.scene.stop(SCENES.game);
    this.scene.start(target); // also stops this overlay
  }
}
