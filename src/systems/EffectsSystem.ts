import Phaser from 'phaser';
import { TEX } from '../assets/AssetLoader';
import { BALANCE } from '../config/balance';
import { COLORS, DEPTH, makeText } from '../ui/theme';

const BONK_WORDS = ['BONK!', 'POW!', 'WHACK!', 'BOP!', 'THWACK!'];

/**
 * All the "juice": particles, pop-up words, floating numbers, screen shake.
 * Gameplay code just says *what* happened (e.g. `effects.bonk(x, y)`)
 * and this class decides how it looks.
 */
export class EffectsSystem {
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private stars: Phaser.GameObjects.Particles.ParticleEmitter;

  /**
   * Text pool. Making a new text object (and its picture on the graphics card)
   * for every "+1" is slow on phones, so finished texts are hidden and reused.
   * They're grouped by content, so a reused "+1" never needs redrawing at all.
   */
  private textPool = new Map<string, Phaser.GameObjects.Text[]>();
  private poolKeys = new Map<Phaser.GameObjects.Text, string>();
  private activeTexts = 0;
  /** Scene time of the last "BONK!"-style word (they're skipped if they come too fast). */
  private lastBonkWordAt = -Infinity;

  constructor(private scene: Phaser.Scene) {
    // Emitters are created once and re-used: `explode()` fires a one-off burst.
    this.sparks = scene.add
      .particles(0, 0, TEX.spark, {
        speed: { min: 220, max: 520 },
        angle: { min: 0, max: 360 },
        scale: { start: 1, end: 0 },
        lifespan: { min: 220, max: 420 },
        gravityY: 900,
        tint: [0xffffff, 0xffe066, 0xffb347],
        emitting: false,
      })
      .setDepth(DEPTH.effects);

    this.stars = scene.add
      .particles(0, 0, TEX.star, {
        speed: { min: 140, max: 300 },
        angle: { min: 0, max: 360 },
        rotate: { min: 0, max: 360 },
        scale: { start: 0.8, end: 0 },
        lifespan: 520,
        emitting: false,
      })
      .setDepth(DEPTH.effects);
  }

  /** Big satisfying hit: raccoon knocked off. */
  bonk(x: number, y: number): void {
    this.sparks.explode(14, x, y);
    this.stars.explode(4, x, y);
    // In a frenzy of taps, one comic word every ~0.1s is plenty (and much cheaper).
    const now = this.scene.time.now;
    if (now - this.lastBonkWordAt > 100) {
      this.lastBonkWordAt = now;
      this.popWord(x, y - 70, Phaser.Utils.Array.GetRandom(BONK_WORDS) as string, '#ffe14d', true);
    }
    this.shake(BALANCE.effects.bonkShakeMs, BALANCE.effects.bonkShakeIntensity);
  }

  /** Smaller hit: a tough raccoon took a tap but is still standing. */
  thud(x: number, y: number): void {
    this.sparks.explode(6, x, y);
    this.shake(BALANCE.effects.bonkShakeMs * 0.6, BALANCE.effects.bonkShakeIntensity * 0.5);
  }

  /** Lighter knock-off effect for hits by defenses (no screen shake, so it doesn't get noisy). */
  pop(x: number, y: number): void {
    this.sparks.explode(10, x, y);
    this.stars.explode(2, x, y);
  }

  /** Expanding water ring + droplets (sprinkler). */
  splash(x: number, y: number, radius: number): void {
    const ring = this.scene.add.circle(x, y, radius).setStrokeStyle(10, 0x7cc8ff, 0.8).setDepth(DEPTH.effects).setScale(0.15);
    this.scene.tweens.add({
      targets: ring,
      scale: 1,
      alpha: 0,
      duration: 450,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      const drop = this.scene.add.circle(x, y, 6, 0x9fd4ff).setDepth(DEPTH.effects);
      this.scene.tweens.add({
        targets: drop,
        x: x + Math.cos(a) * radius * Phaser.Math.FloatBetween(0.6, 1),
        y: y + Math.sin(a) * radius * Phaser.Math.FloatBetween(0.6, 1),
        alpha: 0,
        duration: 450,
        ease: 'Quad.easeOut',
        onComplete: () => drop.destroy(),
      });
    }
  }

  /** Electric zap: a few jagged yellow bolts bursting out of a point (electric fence). */
  zap(x: number, y: number): void {
    const g = this.scene.add.graphics().setDepth(DEPTH.effects);
    for (let b = 0; b < 5; b++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const pts = [new Phaser.Math.Vector2(x, y)];
      for (let s = 1; s <= 4; s++) {
        const dist = s * 14;
        const jitter = Phaser.Math.FloatBetween(-0.5, 0.5);
        pts.push(new Phaser.Math.Vector2(x + Math.cos(angle + jitter) * dist, y + Math.sin(angle + jitter) * dist));
      }
      g.lineStyle(7, 0xffe14d, 0.9);
      g.strokePoints(pts);
      g.lineStyle(2.5, 0xffffff);
      g.strokePoints(pts);
    }
    this.sparks.explode(8, x, y);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  /** Puff of grey smoke (ninja teleport). */
  smoke(x: number, y: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Phaser.Math.FloatBetween(-0.3, 0.3);
      const puff = this.scene.add
        .circle(x, y, Phaser.Math.Between(16, 26), 0xd8dbe2, 0.85)
        .setDepth(DEPTH.effects)
        .setScale(0.4);
      this.scene.tweens.add({
        targets: puff,
        x: x + Math.cos(a) * 55,
        y: y + Math.sin(a) * 40 - 20,
        scale: 1.3,
        alpha: 0,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }

  /** Comic word at a spot, e.g. "WOOF!". Always shown. */
  word(x: number, y: number, text: string, color = '#ffe14d'): void {
    this.popWord(x, y, text, color, false);
  }

  shake(durationMs: number, intensity: number): void {
    this.scene.cameras.main.shake(durationMs, intensity);
  }

  /**
   * A number/word that pops up and drifts away, e.g. "+1" or "-5".
   * `optional` ones (the constant "+1"s) are skipped when the screen is already busy.
   */
  floatText(x: number, y: number, text: string, color: string = COLORS.trash, size = 40, optional = false): void {
    const t = this.takeText(text, size, color, optional);
    if (!t) return;
    t.setPosition(x, y).setScale(0.4);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: t,
      y: y - 90,
      alpha: 0,
      delay: 250,
      duration: 550,
      ease: 'Quad.easeIn',
      onComplete: () => this.returnText(t),
    });
  }

  /** Shows the bonk radius where you tapped and missed, so you learn the hit area. */
  tapRing(x: number, y: number, radius: number): void {
    const ring = this.scene.add
      .circle(x, y, radius)
      .setStrokeStyle(4, 0xffffff, 0.7)
      .setDepth(DEPTH.effects)
      .setScale(0.5);
    this.scene.tweens.add({
      targets: ring,
      scale: 1,
      alpha: 0,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  /** Comic-book word that punches in, tilted. */
  private popWord(x: number, y: number, word: string, color: string, optional: boolean): void {
    const t = this.takeText(word, 46, color, optional);
    if (!t) return;
    t.setPosition(x, y).setAngle(Phaser.Math.Between(-15, 15)).setScale(0.2);
    this.scene.tweens.add({ targets: t, scale: 1.15, duration: 120, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: t,
      y: y - 40,
      alpha: 0,
      delay: 220,
      duration: 300,
      onComplete: () => this.returnText(t),
    });
  }

  /** Get a text object showing `text`: a reused one if possible, else a new one. Null = skipped (too busy). */
  private takeText(text: string, size: number, color: string, optional: boolean): Phaser.GameObjects.Text | null {
    if (optional && this.activeTexts >= BALANCE.effects.maxFloatingTexts) return null;
    const key = `${size}|${color}|${text}`;
    let t = this.textPool.get(key)?.pop();
    if (!t) {
      t = makeText(this.scene, 0, 0, text, size, color).setDepth(DEPTH.effects);
      this.poolKeys.set(t, key);
    }
    this.activeTexts += 1;
    return t.setVisible(true).setActive(true).setAlpha(1).setAngle(0).setScale(1);
  }

  /** Hide a finished text and keep it for next time. */
  private returnText(t: Phaser.GameObjects.Text): void {
    this.activeTexts -= 1;
    t.setVisible(false).setActive(false);
    const key = this.poolKeys.get(t)!;
    const list = this.textPool.get(key);
    if (list) list.push(t);
    else this.textPool.set(key, [t]);
  }
}
