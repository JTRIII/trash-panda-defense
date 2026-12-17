import Phaser from 'phaser';
import { TEX } from '../../assets/AssetLoader';
import { SFX } from '../../assets/SynthSounds';
import { GameAudio } from '../../services/AudioService';
import { Upgrades, type SprinklerStats } from '../../systems/Upgrades';
import { levelBadge, type Defense, type DefenseContext } from './Defense';

/**
 * Sprinkler: when it's charged and a raccoon comes within `radius` of the can,
 * it sprays, shoving every raccoon in that circle away from the can.
 * It doesn't knock raccoons out, but it buys you time.
 */
export class Sprinkler implements Defense {
  private head: Phaser.GameObjects.Image;
  private badge: Phaser.GameObjects.Text;
  private stats!: SprinklerStats;
  private timer = 0;

  constructor(
    private ctx: DefenseContext,
    x: number,
    y: number,
    level: number,
  ) {
    const scene = ctx.scene;
    this.head = scene.add.image(x, y, TEX.sprinkler).setDepth(y);
    this.badge = levelBadge(scene, x, y + 52).setDepth(y);
    this.setLevel(level);
    this.timer = this.stats.intervalMs * 0.5; // first spray comes sooner
  }

  setLevel(level: number): void {
    this.stats = Upgrades.sprinklerStats(level);
    this.badge.setText(`Lv ${level}`);
  }

  tick(dtMs: number): void {
    this.timer -= dtMs;
    if (this.timer > 0) return;

    const targets = this.raccoonsInRange();
    if (targets.length === 0) {
      this.timer = 150; // charged and waiting
      return;
    }
    this.spray(targets);
    this.timer = this.stats.intervalMs;
  }

  private raccoonsInRange() {
    const { can } = this.ctx;
    return this.ctx.raccoons().filter(
      (r) => r.isAlive && Phaser.Math.Distance.Between(can.x, can.y, r.x, r.y) < this.stats.radius,
    );
  }

  private spray(targets: ReturnType<Sprinkler['raccoonsInRange']>): void {
    const { can, effects, scene } = this.ctx;
    for (const r of targets) {
      const dx = r.x - can.x;
      const dy = r.y - can.y;
      const d = Math.hypot(dx, dy) || 1;
      r.shove(dx / d, dy / d, this.stats.push);
    }

    effects.splash(can.x, can.y, this.stats.radius);
    GameAudio.play(SFX.splash);

    // Spin the head.
    scene.tweens.add({ targets: this.head, angle: 360, duration: 400, onComplete: () => this.head.setAngle(0) });
  }
}
