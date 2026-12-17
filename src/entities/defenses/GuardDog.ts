import Phaser from 'phaser';
import { DOG_ART_FACES_LEFT, TEX } from '../../assets/AssetLoader';
import { SFX } from '../../assets/SynthSounds';
import { BALANCE } from '../../config/balance';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config/gameConfig';
import { GameAudio } from '../../services/AudioService';
import { Upgrades, type GuardDogStats } from '../../systems/Upgrades';
import type { Raccoon } from '../Raccoon';
import { isOnScreen, levelBadge, type Defense, type DefenseContext } from './Defense';

/**
 * Guard Dog: patrols left and right in front of the can. If a raccoon comes
 * within its leash, it chases it; touching a raccoon scares it off (knocked
 * away, whatever its HP). After each scare the dog rests for `restMs`.
 */
export class GuardDog implements Defense {
  private body: Phaser.GameObjects.Container;
  private art: Phaser.GameObjects.Image;
  private badge: Phaser.GameObjects.Text;
  private stats!: GuardDogStats;
  private restTimer = 0;
  /** Which end of the patrol line we're walking to. */
  private patrolTargetX: number = BALANCE.defenses.guardDog.patrolMaxX;
  private walkClock = 0;

  constructor(
    private ctx: DefenseContext,
    x: number,
    y: number,
    level: number,
  ) {
    const scene = ctx.scene;
    const shadow = scene.add.image(0, 30, TEX.shadow).setScale(0.8).setAlpha(0.3);
    this.art = scene.add.image(0, 0, TEX.dog);
    this.badge = levelBadge(scene, 0, 48);
    this.body = scene.add.container(x, y, [shadow, this.art, this.badge]).setDepth(y);
    this.setLevel(level);
  }

  setLevel(level: number): void {
    this.stats = Upgrades.guardDogStats(level);
    this.badge.setText(`Lv ${level}`);
  }

  tick(dtMs: number): void {
    const cfg = BALANCE.defenses.guardDog;
    const dt = dtMs / 1000;

    // Resting after a scare: sit still, slightly faded.
    if (this.restTimer > 0) {
      this.restTimer -= dtMs;
      this.art.setAlpha(0.6);
      this.art.rotation = 0;
      if (this.restTimer <= 0) this.art.setAlpha(1);
      return;
    }

    // Pick where to go: chase the nearest raccoon near the can, or patrol.
    const prey = this.findPrey();
    let tx: number;
    let ty: number;
    if (prey) {
      tx = prey.x;
      ty = prey.y;
    } else {
      if (Math.abs(this.body.x - this.patrolTargetX) < 10) {
        this.patrolTargetX = this.patrolTargetX === cfg.patrolMaxX ? cfg.patrolMinX : cfg.patrolMaxX;
      }
      tx = this.patrolTargetX;
      ty = cfg.y;
    }

    // Walk toward the target.
    const dx = tx - this.body.x;
    const dy = ty - this.body.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const step = Math.min(dist, this.stats.speed * dt);
      this.body.x += (dx / dist) * step;
      this.body.y += (dy / dist) * step;
      this.art.setFlipX(DOG_ART_FACES_LEFT ? dx > 0 : dx < 0);
      this.walkClock += dtMs;
      this.art.rotation = Math.sin(this.walkClock * 0.02) * 0.1;
      this.art.y = -Math.abs(Math.sin(this.walkClock * 0.02)) * 6;
    }
    this.body.setDepth(this.body.y);

    // Scare anything we bump into.
    for (const r of this.ctx.raccoons()) {
      if (!r.isAlive) continue;
      if (Phaser.Math.Distance.Between(this.body.x, this.body.y, r.x, r.y) < cfg.touchRadius + r.hitRadius * 0.6) {
        this.scare(r);
        break;
      }
    }
  }

  /** Nearest living, on-screen raccoon within the leash distance of the can. */
  private findPrey(): Raccoon | null {
    const { can } = this.ctx;
    const leash = BALANCE.defenses.guardDog.leash;
    let best: Raccoon | null = null;
    let bestDist = Infinity;
    for (const r of this.ctx.raccoons()) {
      if (!r.isAlive || !isOnScreen(r.x, r.y, GAME_WIDTH, GAME_HEIGHT)) continue;
      if (Phaser.Math.Distance.Between(can.x, can.y, r.x, r.y) > leash) continue;
      const d = Phaser.Math.Distance.Between(this.body.x, this.body.y, r.x, r.y);
      if (d < bestDist) {
        best = r;
        bestDist = d;
      }
    }
    return best;
  }

  private scare(r: Raccoon): void {
    this.ctx.scareRaccoon(r);
    this.ctx.effects.word(this.body.x, this.body.y - 60, 'WOOF!', '#ffffff');
    GameAudio.play(SFX.woof);
    this.restTimer = this.stats.restMs;

    // Lunge.
    this.ctx.scene.tweens.add({ targets: this.art, scaleX: 1.25, scaleY: 0.85, duration: 90, yoyo: true });
  }
}
