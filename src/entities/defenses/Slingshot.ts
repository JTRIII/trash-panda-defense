import Phaser from 'phaser';
import { TEX } from '../../assets/AssetLoader';
import { SFX } from '../../assets/SynthSounds';
import { BALANCE } from '../../config/balance';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config/gameConfig';
import { GameAudio } from '../../services/AudioService';
import { Upgrades, type SlingshotStats } from '../../systems/Upgrades';
import { DEPTH } from '../../ui/theme';
import type { Raccoon } from '../Raccoon';
import { isOnScreen, levelBadge, type Defense, type DefenseContext } from './Defense';

interface Pebble {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  lifeMs: number;
}

/**
 * Slingshot turret: every `fireIntervalMs` it aims at the nearest raccoon in
 * range and fires a pebble. A pebble hits the first raccoon it touches.
 */
export class Slingshot implements Defense {
  private sprite: Phaser.GameObjects.Image;
  private badge: Phaser.GameObjects.Text;
  private stats!: SlingshotStats;
  private timer = 600;
  private pebbles: Pebble[] = [];

  constructor(
    private ctx: DefenseContext,
    private x: number,
    private y: number,
    level: number,
  ) {
    const scene = ctx.scene;
    scene.add.image(x, y + 42, TEX.shadow).setAlpha(0.3).setDepth(y - 1);
    this.sprite = scene.add.image(x, y, TEX.slingshot).setOrigin(0.5, 0.8).setDepth(y);
    this.badge = levelBadge(scene, x, y + 62).setDepth(y);
    this.setLevel(level);
  }

  setLevel(level: number): void {
    this.stats = Upgrades.slingshotStats(level);
    this.badge.setText(`Lv ${level}`);
  }

  tick(dtMs: number): void {
    this.updatePebbles(dtMs);

    this.timer -= dtMs;
    if (this.timer > 0) return;

    const target = this.findTarget();
    if (target) {
      this.fire(target);
      this.timer = this.stats.fireIntervalMs;
    } else {
      this.timer = 100; // nothing in range: look again soon
    }
  }

  /** Nearest living, on-screen raccoon within range. */
  private findTarget(): Raccoon | null {
    let best: Raccoon | null = null;
    let bestDist = this.stats.range;
    for (const r of this.ctx.raccoons()) {
      if (!r.isAlive || !isOnScreen(r.x, r.y, GAME_WIDTH, GAME_HEIGHT)) continue;
      const d = Phaser.Math.Distance.Between(this.x, this.y, r.x, r.y);
      if (d < bestDist) {
        best = r;
        bestDist = d;
      }
    }
    return best;
  }

  private fire(target: Raccoon): void {
    const angle = Phaser.Math.Angle.Between(this.x, this.y - 40, target.x, target.y);
    // The art points up, so add 90° to face the target.
    this.sprite.setRotation(angle + Math.PI / 2);

    // Recoil "twang".
    this.ctx.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setScale(1.15, 0.85);
    this.ctx.scene.tweens.add({ targets: this.sprite, scaleX: 1, scaleY: 1, duration: 200, ease: 'Back.easeOut' });

    const speed = BALANCE.defenses.slingshot.pebbleSpeed;
    const img = this.ctx.scene.add.image(this.x, this.y - 40, TEX.pebble).setDepth(DEPTH.flying);
    this.pebbles.push({ img, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, lifeMs: 1200 });
    GameAudio.play(SFX.shoot);
  }

  /** Move pebbles; the first living raccoon a pebble touches gets hit. */
  private updatePebbles(dtMs: number): void {
    const dt = dtMs / 1000;
    this.pebbles = this.pebbles.filter((p) => {
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.img.rotation += 12 * dt;
      p.lifeMs -= dtMs;

      for (const r of this.ctx.raccoons()) {
        if (r.isAlive && Phaser.Math.Distance.Between(p.img.x, p.img.y, r.x, r.y) < r.hitRadius) {
          this.ctx.hitRaccoon(r);
          p.img.destroy();
          return false;
        }
      }
      if (p.lifeMs <= 0) {
        p.img.destroy();
        return false;
      }
      return true;
    });
  }
}
