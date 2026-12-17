import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { createSettingsToggles } from '../ui/SettingsToggles';
import { COLORS, makeText } from '../ui/theme';
import type { GameScene } from './GameScene';

/** In-game pause menu, drawn over the paused GameScene. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super(SCENES.pause);
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    const gameScene = this.scene.get(SCENES.game) as GameScene;

    // Dimmer that also blocks taps from reaching the game.
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b140a, 0.85).setOrigin(0).setInteractive();

    makeText(this, cx, 220, 'PAUSED', 96, COLORS.trash);

    new Button(this, cx, 420, 'RESUME', () => this.resume(), { icon: ICON.play, width: 480, height: 120, fontSize: 52 });

    createSettingsToggles(this, cx, 600);

    new Button(this, cx, 960, 'QUIT RUN', () => {
      new ConfirmDialog(this, 'Quit this run?\nYou keep the trash you earned.', 'QUIT', () => {
        this.scene.stop();
        gameScene.quitRun();
      });
    }, { width: 480, height: 100, fontSize: 40, color: COLORS.buttonDanger, shadowColor: COLORS.buttonDangerShadow });

    this.cameras.main.fadeIn(150, 0, 0, 0);
  }

  private resume(): void {
    this.scene.stop();
    this.scene.resume(SCENES.game);
  }
}
