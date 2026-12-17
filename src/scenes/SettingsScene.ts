import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { Music } from '../services/MusicService';
import { SaveManager } from '../services/SaveManager';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { createSettingsToggles } from '../ui/SettingsToggles';
import { COLORS, drawBackground, makeText } from '../ui/theme';
import { fadeIn, goToScene } from '../ui/transitions';

/** Settings: sound, music, and resetting progress. */
export class SettingsScene extends Phaser.Scene {
  constructor() {
    super(SCENES.settings);
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    drawBackground(this, GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b140a, 0.6).setOrigin(0);
    Music.play(MUSIC.menu);

    makeText(this, cx, 160, 'SETTINGS', 86, COLORS.trash);

    createSettingsToggles(this, cx, 360);

    new Button(this, cx, 680, 'Reset progress', () => this.confirmReset(), {
      icon: ICON.bin,
      width: 480,
      height: 100,
      fontSize: 36,
      color: COLORS.buttonDanger,
      shadowColor: COLORS.buttonDangerShadow,
    });
    makeText(this, cx, 760, 'Deletes trash, upgrades, defenses and records.', 22, COLORS.muted);

    new Button(this, cx, 1100, 'BACK', () => goToScene(this, SCENES.menu), {
      width: 440,
      height: 100,
      fontSize: 44,
      color: COLORS.buttonSecondary,
      shadowColor: COLORS.buttonSecondaryShadow,
    });

    makeText(this, cx, 1220, 'Trash Panda Defense v0.1', 20, COLORS.muted);
    fadeIn(this);
  }

  private confirmReset(): void {
    new ConfirmDialog(this, 'Reset ALL progress?\nThis cannot be undone.', 'YES, RESET', async () => {
      await SaveManager.reset();
      const done = makeText(this, GAME_WIDTH / 2, 860, 'Progress reset!', 40, '#7dff7a');
      this.tweens.add({ targets: done, alpha: 0, delay: 1200, duration: 400, onComplete: () => done.destroy() });
    });
  }
}
