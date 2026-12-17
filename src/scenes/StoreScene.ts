import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { SFX } from '../assets/SynthSounds';
import { BALANCE } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { GameAudio } from '../services/AudioService';
import { Music } from '../services/MusicService';
import { PRODUCTS, type ProductId } from '../services/PurchaseService';
import { SaveManager } from '../services/SaveManager';
import { Marshmallows } from '../systems/Marshmallows';
import { Button } from '../ui/Button';
import { IconText } from '../ui/IconText';
import { SHOP_ROW_HEIGHT, ShopRow } from '../ui/ShopRow';
import { COLORS, drawBackground, makeText } from '../ui/theme';
import { fadeIn, goToScene } from '../ui/transitions';

/** Where to go when BACK is pressed. */
export interface StoreData {
  returnTo?: string;
}

const PACKS: ProductId[] = ['marshmallows_small', 'marshmallows_medium', 'marshmallows_large'];

/**
 * The marshmallow store: free marshmallows from ads, marshmallow packs
 * (real money, through PurchaseService), No Ads, and trading marshmallows for trash.
 */
export class StoreScene extends Phaser.Scene {
  private returnTo: string = SCENES.menu;
  /** True while a purchase or ad is in progress (ignore other taps). */
  private busy = false;

  private marshText!: IconText;
  private trashText!: IconText;
  private adRow!: ShopRow;
  private packRows = new Map<ProductId, ShopRow>();
  private noAdsRow!: ShopRow;
  private crateRows: ShopRow[] = [];

  constructor() {
    super(SCENES.store);
  }

  init(data: StoreData): void {
    this.returnTo = data?.returnTo ?? SCENES.menu;
    this.busy = false;
    this.packRows = new Map();
    this.crateRows = [];
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    drawBackground(this, GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1a0b14, 0.65).setOrigin(0);

    makeText(this, cx, 105, 'MARSHMALLOWS', 70, '#ffd6ea');
    this.marshText = new IconText(this, cx - 140, 190, ICON.marshmallow, '', 46, '#ffe4f0');
    this.trashText = new IconText(this, cx + 150, 190, ICON.trash, '', 40, COLORS.trash);

    let y = 290;
    const next = () => {
      const rowY = y;
      y += SHOP_ROW_HEIGHT;
      return rowY;
    };
    const good = { buttonColor: COLORS.buttonGood, buttonShadow: COLORS.buttonGoodShadow };

    // Free marshmallows (rewarded ad, a few per day).
    this.adRow = new ShopRow(this, cx, next(), ICON.tv, () => this.watchAd(), good);

    // Packs (real money).
    for (const id of PACKS) {
      this.packRows.set(id, new ShopRow(this, cx, next(), ICON.marshmallow, () => this.buy(id)));
    }
    this.noAdsRow = new ShopRow(this, cx, next(), ICON.tv, () => this.buy('no_ads'));

    // Trade marshmallows for trash.
    BALANCE.marshmallows.crates.forEach((_, i) => {
      this.crateRows.push(new ShopRow(this, cx, next(), ICON.trash, () => this.buyCrate(i), good));
    });

    // Apple requires a way to restore purchases (e.g. No Ads after reinstalling).
    const restore = makeText(this, cx, 1080, 'Restore purchases', 26, COLORS.muted).setInteractive({ useHandCursor: true });
    restore.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.restore());

    new Button(this, cx, 1185, 'BACK', () => goToScene(this, this.returnTo), {
      width: 440,
      height: 100,
      fontSize: 42,
      color: COLORS.buttonSecondary,
      shadowColor: COLORS.buttonSecondaryShadow,
    });

    this.refresh();
    Music.play(MUSIC.menu);
    fadeIn(this);
  }

  // ---------------------------------------------------------------------------

  private async watchAd(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const got = await Marshmallows.watchStoreAd();
    this.busy = false;
    if (got > 0) this.celebrate(this.adRow, `+${got}`);
    this.refresh();
  }

  private async buy(id: ProductId): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const ok = await Marshmallows.buy(id);
    this.busy = false;
    if (!this.scene.isActive()) return;
    if (ok) {
      const product = PRODUCTS.find((p) => p.id === id)!;
      const row = id === 'no_ads' ? this.noAdsRow : this.packRows.get(id)!;
      this.celebrate(row, product.marshmallows > 0 ? `+${product.marshmallows}` : 'Thank you!');
    }
    this.refresh();
  }

  private buyCrate(index: number): void {
    if (this.busy || !Marshmallows.buyCrate(index)) return;
    this.celebrate(this.crateRows[index], `+${BALANCE.marshmallows.crates[index].trash}`, COLORS.trash);
    this.refresh();
  }

  private async restore(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    GameAudio.play(SFX.click);
    const count = await Marshmallows.restore();
    this.busy = false;
    const msg = makeText(this, GAME_WIDTH / 2, 1035, count > 0 ? 'Purchases restored!' : 'Nothing to restore', 30, '#7dff7a');
    this.tweens.add({ targets: msg, alpha: 0, delay: 1200, duration: 400, onComplete: () => msg.destroy() });
    this.refresh();
  }

  /** Cha-ching, a little row bounce, and the reward floating up. */
  private celebrate(row: ShopRow, text: string, color = '#ffd6ea'): void {
    GameAudio.play(SFX.buy);
    this.tweens.add({ targets: row, scale: 1.04, duration: 90, yoyo: true });
    const t = makeText(this, row.x + 120, row.y - 10, text, 44, color);
    this.tweens.add({ targets: t, y: t.y - 80, alpha: 0, delay: 300, duration: 600, onComplete: () => t.destroy() });
  }

  /** Redraw every label (a balance changed). */
  private refresh(): void {
    this.marshText.setText(`${Marshmallows.balance()}`);
    this.trashText.setText(`${SaveManager.data.trash}`);

    const left = Marshmallows.storeAdsLeft();
    const reward = BALANCE.marshmallows.storeAdReward;
    if (left > 0) {
      this.adRow.set('Free marshmallows', `Watch an ad: +${reward}  (${left} left today)`, 'WATCH', true, ICON.tv);
    } else {
      this.adRow.set('Free marshmallows', 'No more today. Come back tomorrow!', 'DONE', false);
    }

    for (const [id, row] of this.packRows) {
      const p = PRODUCTS.find((x) => x.id === id)!;
      row.set(`${p.title}: ${p.marshmallows}`, p.badge ? `★ ${p.badge}` : 'For revives and trash crates', p.price, true);
    }

    const noAds = PRODUCTS.find((x) => x.id === 'no_ads')!;
    if (SaveManager.data.noAds) {
      this.noAdsRow.set('No Ads', 'Thanks for your support!', 'OWNED', false);
    } else {
      this.noAdsRow.set('No Ads', 'No more ads between games', noAds.price, true);
    }

    BALANCE.marshmallows.crates.forEach((crate, i) => {
      this.crateRows[i].set(crate.name, `Trade for ${crate.trash} trash`, `${crate.marshmallows}`, Marshmallows.canAfford(crate.marshmallows), ICON.marshmallow);
    });
  }
}
