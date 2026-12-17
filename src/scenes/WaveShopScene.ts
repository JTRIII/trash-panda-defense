import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { BALANCE } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { SFX } from '../assets/SynthSounds';
import { Ads } from '../services/AdService';
import { GameAudio } from '../services/AudioService';
import { Marshmallows } from '../systems/Marshmallows';
import { Upgrades } from '../systems/Upgrades';
import { Button } from '../ui/Button';
import { ShopPanel } from '../ui/ShopPanel';
import { ShopRow } from '../ui/ShopRow';
import { IconText } from '../ui/IconText';
import { COLORS, makeText } from '../ui/theme';
import type { GameScene } from './GameScene';

/** What GameScene passes when opening the shop. */
export interface WaveShopData {
  /** The wave that was just cleared. */
  wave: number;
}

/**
 * The between-wave shop. It's drawn *on top of* the paused GameScene
 * (launched with scene.launch, not scene.start), so it can read and change
 * the live run: heal the can, add trash, then resume the game.
 */
export class WaveShopScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private wave = 0;
  /** Trash added by the double-trash ad (0 = not claimed yet). */
  private doubleBonus = 0;
  private busy = false;

  private walletText!: IconText;
  private marshText!: IconText;
  /** Every few waves the ad offer gives marshmallows instead of doubling trash. */
  private marshOffer = false;
  private marshClaimed = false;
  private doubleRow!: ShopRow;
  private repairRow!: ShopRow;
  private panel!: ShopPanel;

  constructor() {
    super(SCENES.waveShop);
  }

  init(data: WaveShopData): void {
    this.wave = data.wave;
    this.doubleBonus = 0;
    this.busy = false;
    this.marshOffer = Marshmallows.isMarshmallowWave(data.wave);
    this.marshClaimed = false;
  }

  create(): void {
    this.gameScene = this.scene.get(SCENES.game) as GameScene;
    const cx = GAME_WIDTH / 2;

    // Dim the paused game behind us.
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b140a, 0.82).setOrigin(0);

    makeText(this, cx, 95, `WAVE ${this.wave} CLEARED!`, 56, '#7dff7a');
    this.walletText = new IconText(this, cx - 120, 175, ICON.trash, '', 48, COLORS.trash);
    this.marshText = new IconText(this, cx + 160, 175, ICON.marshmallow, '', 44, '#ffe4f0');

    // Rewarded ad: double the trash from the wave you just beat.
    this.doubleRow = new ShopRow(this, cx, 280, ICON.tv, () => this.claimDouble(), {
      buttonColor: 0x3fae5a,
      buttonShadow: 0x23733a,
    });

    // Repair the can.
    this.repairRow = new ShopRow(this, cx, 392, BALANCE.repair.icon, () => this.buyRepair());

    this.panel = new ShopPanel(this, cx, 488, () => this.onPurchase());

    new Button(this, cx, 1170, 'NEXT WAVE', () => this.nextWave(), { icon: ICON.play, width: 460, height: 120, fontSize: 50 });

    this.refresh();
    this.cameras.main.fadeIn(200, 0, 0, 0);
  }

  // ---------------------------------------------------------------------------

  private async claimDouble(): Promise<void> {
    if (this.marshOffer) {
      await this.claimMarshmallows();
      return;
    }
    if (this.busy || this.doubleBonus > 0) return;
    this.busy = true;
    const watched = await Ads.showRewardedAd('double_wave_trash');
    this.busy = false;
    if (!watched || !this.scene.isActive()) return;

    const bonus = this.gameScene.economy.waveTrash;
    this.gameScene.economy.add(bonus);
    this.gameScene.economy.bank();
    this.doubleBonus = bonus;
    GameAudio.play(SFX.buy);
    this.refresh();
  }

  /** Marshmallow waves: watch an ad for a few marshmallows. */
  private async claimMarshmallows(): Promise<void> {
    if (this.busy || this.marshClaimed) return;
    this.busy = true;
    const watched = await Ads.showRewardedAd('wave_marshmallows');
    this.busy = false;
    if (!watched || !this.scene.isActive()) return;
    Marshmallows.add(BALANCE.marshmallows.waveAdReward);
    this.marshClaimed = true;
    GameAudio.play(SFX.buy);
    this.refresh();
  }

  private buyRepair(): void {
    const can = this.gameScene.can;
    if (can.hp >= can.maxHp) return;
    if (!Upgrades.spend(Upgrades.repairCost(this.gameScene.repairsBought))) return;
    this.gameScene.repairsBought += 1;
    can.heal(Upgrades.repairAmount(can.maxHp));
    GameAudio.play(SFX.buy);
    this.refresh();
  }

  private onPurchase(): void {
    // Max Health / Locking Lid etc. take effect on the live can immediately.
    this.gameScene.syncUpgrades();
    this.refresh();
  }

  private nextWave(): void {
    if (this.busy) return;
    this.scene.stop();
    this.scene.resume(SCENES.game);
    this.gameScene.continueAfterShop();
  }

  /** Redraw every price/label (the wallet changed). */
  private refresh(): void {
    this.walletText.setText(`${this.gameScene.economy.wallet}`);
    this.marshText.setText(`${Marshmallows.balance()}`);

    const waveTrash = this.gameScene.economy.waveTrash;
    const reward = BALANCE.marshmallows.waveAdReward;
    if (this.marshOffer) {
      this.doubleRow.setIcon(ICON.marshmallow);
      if (this.marshClaimed) this.doubleRow.set('Got them!', `+${reward} marshmallows`, 'DONE', false);
      else this.doubleRow.set('Free marshmallows', `Watch an ad: +${reward} marshmallows`, 'WATCH', true, ICON.tv);
    } else if (this.doubleBonus > 0) {
      this.doubleRow.set('Doubled!', `+${this.doubleBonus} bonus trash added`, 'DONE', false);
    } else {
      this.doubleRow.set('Double wave trash', `Watch an ad: +${waveTrash} trash`, 'WATCH', waveTrash > 0, ICON.tv);
    }

    const can = this.gameScene.can;
    const cost = Upgrades.repairCost(this.gameScene.repairsBought);
    const heal = Math.min(Upgrades.repairAmount(can.maxHp), can.maxHp - can.hp);
    const hpLabel = `HP ${Math.ceil(can.hp)}/${can.maxHp}`;
    if (heal <= 0) {
      this.repairRow.set('Repair', `${hpLabel}: already full`, 'FULL', false);
    } else {
      this.repairRow.set('Repair', `${hpLabel} → +${Math.round(heal)} HP`, `${cost}`, Upgrades.canAfford(cost), ICON.trash);
    }

    this.panel.refresh();
  }
}
