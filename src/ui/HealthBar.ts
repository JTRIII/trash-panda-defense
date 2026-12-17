import Phaser from 'phaser';
import { makeText } from './theme';

/**
 * A health bar with a white "ghost" segment that drains a moment after you
 * take damage, so every hit is easy to see.
 */
export class HealthBar extends Phaser.GameObjects.Container {
  private readonly barWidth: number;
  private readonly barHeight: number;
  private fill: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private pct = 1;
  /** Animated value for the white ghost segment. */
  private ghost = { pct: 1 };

  constructor(scene: Phaser.Scene, x: number, y: number, width = 180, height = 24) {
    super(scene, x, y);
    this.barWidth = width;
    this.barHeight = height;

    const bg = scene.add.graphics();
    bg.fillStyle(0x1a1a1a, 0.85);
    bg.fillRoundedRect(-width / 2 - 4, -height / 2 - 4, width + 8, height + 8, 10);

    this.fill = scene.add.graphics();
    this.label = makeText(scene, 0, 0, '', 18);

    this.add([bg, this.fill, this.label]);
    scene.add.existing(this);
  }

  setValue(current: number, max: number): void {
    this.pct = Phaser.Math.Clamp(current / max, 0, 1);
    // Redrawing text is slow on phones: only do it when the number actually changes.
    const label = `${Math.ceil(current)} / ${max}`;
    if (this.label.text !== label) this.label.setText(label);

    // Let the ghost bar catch up after a short delay.
    this.scene.tweens.killTweensOf(this.ghost);
    if (this.ghost.pct < this.pct) this.ghost.pct = this.pct;
    this.scene.tweens.add({
      targets: this.ghost,
      pct: this.pct,
      delay: 250,
      duration: 350,
      ease: 'Quad.easeOut',
      onUpdate: () => this.redraw(),
    });
    this.redraw();
  }

  private redraw(): void {
    const w = this.barWidth;
    const h = this.barHeight;
    const g = this.fill;
    g.clear();
    // Ghost (recent damage).
    this.drawSegment(w * this.ghost.pct, h, 0xffffff, 0.9);
    // Real health, coloured by how healthy we are.
    const color = this.pct > 0.5 ? 0x4cd964 : this.pct > 0.25 ? 0xffcc00 : 0xff3b30;
    this.drawSegment(w * this.pct, h, color, 1);
  }

  /** Draws one left-aligned bar segment (skips tiny ones, which render oddly when rounded). */
  private drawSegment(width: number, height: number, color: number, alpha: number): void {
    if (width < 1) return;
    const radius = Math.min(6, width / 2);
    this.fill.fillStyle(color, alpha);
    this.fill.fillRoundedRect(-this.barWidth / 2, -height / 2, width, height, radius);
  }
}
