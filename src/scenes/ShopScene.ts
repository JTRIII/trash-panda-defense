import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { Music } from '../services/MusicService';
import { SaveManager } from '../services/SaveManager';
import { Button } from '../ui/Button';
import { MarshmallowBadge } from '../ui/MarshmallowBadge';
import { ShopPanel } from '../ui/ShopPanel';
import { COLORS, drawBackground, makeText } from '../ui/theme';
import { IconText } from '../ui/IconText';
import { fadeIn, goToScene } from '../ui/transitions';

/** The full-screen shop, reached from the main menu or the Game Over screen. */
export class ShopScene extends Phaser.Scene {
  private walletText!: IconText;
  private panel!: ShopPanel;

  constructor() {
    super(SCENES.shop);
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    drawBackground(this, GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b140a, 0.6).setOrigin(0);

    makeText(this, cx, 130, 'SHOP', 96, COLORS.trash);
    new MarshmallowBadge(this, 20, 46, () => goToScene(this, SCENES.store, { returnTo: SCENES.shop })).setScale(0.85);
    this.walletText = new IconText(this, cx, 235, ICON.trash, '', 52, COLORS.trash);

    makeText(this, cx, 300, 'Everything you buy is permanent!', 26, COLORS.muted);
    this.panel = new ShopPanel(this, cx, 375, () => this.refresh());

    new Button(this, cx, 1070, 'PLAY', () => goToScene(this, SCENES.game), { width: 440, height: 120, fontSize: 56 });
    new Button(this, cx, 1195, 'BACK', () => goToScene(this, SCENES.menu), {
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

  private refresh(): void {
    this.walletText.setText(`${SaveManager.data.trash}`);
    // Little bounce on the wallet when it changes.
    this.walletText.setScale(1.15);
    this.tweens.add({ targets: this.walletText, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.panel.refresh();
  }
}
