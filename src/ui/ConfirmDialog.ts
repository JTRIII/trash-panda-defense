import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig';
import { Button } from './Button';
import { COLORS, DEPTH, makeText } from './theme';

/**
 * A "Are you sure?" pop-up with Yes/No. It blocks taps to everything behind it.
 *
 * Example:
 *   new ConfirmDialog(this, 'Reset all progress?', 'RESET', () => doReset());
 */
export class ConfirmDialog extends Phaser.GameObjects.Container {
  /** `opts.color`/`shadowColor` recolour the confirm button (red by default, for dangerous actions). */
  constructor(
    scene: Phaser.Scene,
    message: string,
    confirmLabel: string,
    onConfirm: () => void,
    opts: { color?: number; shadowColor?: number; icon?: string } = {},
  ) {
    super(scene, 0, 0);
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    // Full-screen dimmer that swallows taps (so buttons behind can't be pressed).
    const blocker = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.7).setOrigin(0).setInteractive();

    const panel = scene.add.graphics();
    panel.fillStyle(0x24361f);
    panel.fillRoundedRect(cx - 300, cy - 230, 600, 460, 32);
    panel.lineStyle(6, 0xffffff, 0.15);
    panel.strokeRoundedRect(cx - 300, cy - 230, 600, 460, 32);

    const text = makeText(scene, cx, cy - 110, message, 38, COLORS.text, { wordWrap: { width: 520 } });

    const yes = new Button(scene, cx, cy + 50, confirmLabel, () => {
      this.destroy();
      onConfirm();
    }, {
      width: 440,
      height: 100,
      fontSize: 42,
      color: opts.color ?? COLORS.buttonDanger,
      shadowColor: opts.shadowColor ?? COLORS.buttonDangerShadow,
      icon: opts.icon,
    });

    const no = new Button(scene, cx, cy + 165, 'CANCEL', () => this.destroy(), {
      width: 440,
      height: 90,
      fontSize: 38,
      color: COLORS.buttonSecondary,
      shadowColor: COLORS.buttonSecondaryShadow,
    });

    this.add([blocker, panel, text, yes, no]);
    this.setDepth(DEPTH.overlay + 100);
    scene.add.existing(this);

    // Pop in.
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 150 });
  }
}
