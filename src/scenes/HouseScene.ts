import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { SFX } from '../assets/SynthSounds';
import { BALANCE, PERK_IDS, type PerkId } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { GameAudio } from '../services/AudioService';
import { Music } from '../services/MusicService';
import { Prestige } from '../systems/Prestige';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IconText } from '../ui/IconText';
import { SHOP_ROW_HEIGHT, ShopRow } from '../ui/ShopRow';
import { COLORS, drawBackground, makeText } from '../ui/theme';
import { fadeIn, goToScene } from '../ui/transitions';

const P = BALANCE.prestige;
const GOLD = '#ffd23f';

/**
 * Prestige screen: "Move House" for Golden Bottle Caps, and the perk shop
 * where caps buy permanent bonuses.
 */
export class HouseScene extends Phaser.Scene {
  private capsText!: IconText;
  private houseText!: Phaser.GameObjects.Text;
  private moveRow!: ShopRow;
  private perkRows = new Map<PerkId, ShopRow>();

  constructor() {
    super(SCENES.house);
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    this.perkRows = new Map();
    drawBackground(this, GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1a1405, 0.7).setOrigin(0);

    makeText(this, cx, 90, 'GOLDEN CAPS', 72, GOLD);
    this.capsText = new IconText(this, cx, 175, ICON.cap, '', 52, GOLD);
    this.houseText = makeText(this, cx, 240, '', 26, COLORS.muted);

    this.moveRow = new ShopRow(this, cx, 330, ICON.house, () => this.askToMove(), {
      buttonColor: COLORS.buttonDanger,
      buttonShadow: COLORS.buttonDangerShadow,
    });
    makeText(this, cx, 405, 'Go further for more caps! Parking Lot counts +5 waves,\nCampground +10.', 22, COLORS.muted);

    makeText(this, cx, 465, 'PERKS: kept forever, even after moving', 28);
    PERK_IDS.forEach((id, i) => {
      const row = new ShopRow(this, cx, 540 + i * SHOP_ROW_HEIGHT, P.perks[id].icon, () => this.buyPerk(id, row));
      this.perkRows.set(id, row);
    });

    new Button(this, cx, 1210, 'BACK', () => goToScene(this, SCENES.menu), {
      width: 440,
      height: 90,
      fontSize: 40,
      color: COLORS.buttonSecondary,
      shadowColor: COLORS.buttonSecondaryShadow,
    });

    this.refresh();
    Music.play(MUSIC.menu);
    fadeIn(this);
  }

  private askToMove(): void {
    const caps = Prestige.capsFor(Prestige.houseBest());
    new ConfirmDialog(
      this,
      `Move to House ${Prestige.houseNumber() + 1} for +${caps} Golden Caps?\nTrash, upgrades and defenses reset.`,
      'MOVE!',
      () => this.move(),
      { icon: ICON.house },
    );
  }

  private move(): void {
    const earned = Prestige.moveHouse();
    if (earned <= 0) return;
    GameAudio.play(SFX.waveClear);
    this.cameras.main.flash(300, 255, 220, 120);
    const t = makeText(this, GAME_WIDTH / 2, 640, `Welcome to House ${Prestige.houseNumber()}!\n+${earned} Golden Caps`, 50, GOLD).setDepth(10);
    t.setScale(0.3);
    this.tweens.chain({
      targets: t,
      tweens: [
        { scale: 1, duration: 350, ease: 'Back.easeOut' },
        { alpha: 0, y: 560, delay: 1400, duration: 400 },
      ],
      onComplete: () => t.destroy(),
    });
    this.refresh();
  }

  private buyPerk(id: PerkId, row: ShopRow): void {
    if (!Prestige.buyPerk(id)) return;
    GameAudio.play(SFX.buy);
    this.tweens.add({ targets: row, scale: 1.04, duration: 80, yoyo: true });
    this.refresh();
  }

  private refresh(): void {
    this.capsText.setText(`${Prestige.caps()}`);
    const best = Prestige.houseBest();
    this.houseText.setText(`House ${Prestige.houseNumber()}  ·  Best house wave: ${best}`);

    if (Prestige.canMove()) {
      this.moveRow.set('Move House', `Move now for +${Prestige.capsFor(best)} caps`, 'MOVE', true);
    } else {
      this.moveRow.set('Move House', `Unlocks at house wave ${P.minHouseWave} (best: ${best})`, 'LOCKED', false);
    }

    for (const [id, row] of this.perkRows) {
      const cfg = P.perks[id];
      const level = Prestige.perkLevel(id);
      const lv = `Lv ${level}/${cfg.maxLevel}`;
      if (Prestige.isPerkMaxed(id)) {
        row.set(cfg.name, `${lv} · ${Prestige.perkEffect(id, level)}`, 'MAX', false);
      } else {
        const cost = Prestige.perkCost(id);
        const now = level > 0 ? `${Prestige.perkEffect(id, level)} → ` : '';
        row.set(cfg.name, `${lv} · ${now}${Prestige.perkEffect(id, level + 1)}`, `${cost}`, Prestige.caps() >= cost, ICON.cap);
      }
    }
  }
}
