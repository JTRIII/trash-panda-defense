import Phaser from 'phaser';
import { TEX } from '../../assets/AssetLoader';
import { SFX } from '../../assets/SynthSounds';
import { GameAudio } from '../../services/AudioService';
import { Upgrades, type FenceStats } from '../../systems/Upgrades';
import type { Raccoon } from '../Raccoon';
import { levelBadge, type Defense, type DefenseContext } from './Defense';

/**
 * The arc runs from ARC_FROM to ARC_TO degrees around the can
 * (0 = right, 90 = straight up, 180 = left). Going a bit past 0 and 180
 * closes the sides, since raccoons also come in from the left and right.
 */
const ARC_FROM = -15;
const ARC_TO = 195;
const PICKETS = 25;
/** Raccoons count as "touching" the fence when they're between radius - TOUCH_DEPTH and radius. */
const TOUCH_DEPTH = 40;
/** A raccoon that just bounced can't bounce again for this long (stops double hits). */
const BOUNCE_COOLDOWN_MS = 500;
/** Heights of the two rails above the ground (px). */
const RAIL_HEIGHTS = [16, 38];

/**
 * Fence: a ring of pickets around the can. A raccoon that walks into it gets
 * bounced back, but each bounce breaks a picket. A broken fence lets
 * raccoons through until it's mended (slowly during a wave, fully between waves).
 *
 * With the Electrify upgrade, each bounce may also zap the raccoon for 1 hit.
 */
export class Fence implements Defense {
  private stats!: FenceStats;
  private level = 0;
  /** How many bounces it has left before it's broken. */
  private planks = 0;
  private regenTimer = 0;
  private posts: Phaser.GameObjects.Image[] = [];
  private rails: Phaser.GameObjects.Graphics[] = [];
  /** Which pickets disappear first as the fence gets damaged (random, but fixed for this fence). */
  private breakOrder: number[];
  /** Raccoons that recently bounced → ms until they can bounce again. */
  private cooldowns = new Map<Raccoon, number>();
  private badge: Phaser.GameObjects.Text;
  private electrified = false;
  private clock = 0;
  /** When "FENCE DOWN!" was last shown (so it doesn't spam while mended pickets break again). */
  private lastDownMsgAt = -Infinity;
  private readonly cx: number;
  private readonly cy: number;

  constructor(
    private ctx: DefenseContext,
    level: number,
  ) {
    const scene = ctx.scene;
    this.cx = ctx.can.x;
    this.cy = ctx.can.y;
    this.stats = Upgrades.fenceStats(level);
    const r = this.stats.radius;

    // Pickets along the arc. Each one's depth is its y, so raccoons in front of it are drawn over it.
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < PICKETS; i++) {
      const a = Phaser.Math.DegToRad(ARC_FROM + ((ARC_TO - ARC_FROM) * i) / (PICKETS - 1));
      points.push(new Phaser.Math.Vector2(this.cx + Math.cos(a) * r, this.cy - Math.sin(a) * r));
    }
    // One rail piece between each pair of pickets, drawn just behind them.
    for (let i = 0; i < points.length - 1; i++) {
      const g = scene.add.graphics().setDepth((points[i].y + points[i + 1].y) / 2 - 1);
      this.rails.push(g);
    }
    for (const p of points) {
      this.posts.push(scene.add.image(p.x, p.y, TEX.fencePost).setOrigin(0.5, 1).setDepth(p.y));
    }
    this.breakOrder = Phaser.Utils.Array.Shuffle([...Array(PICKETS).keys()]);

    this.badge = levelBadge(scene, this.cx, this.cy - r - 72).setDepth(this.cy - r);
    this.setLevel(level);
    this.planks = this.stats.durability;
    this.updateLook();
  }

  setLevel(level: number): void {
    const oldDurability = this.level > 0 ? this.stats.durability : 0;
    this.level = level;
    this.stats = Upgrades.fenceStats(level);
    // A tougher fence gets the extra pickets straight away.
    if (oldDurability > 0) this.planks += Math.max(0, this.stats.durability - oldDurability);

    this.electrified = this.stats.zapChance > 0;
    const zap = Upgrades.level('electrify');
    this.badge.setText(zap > 0 ? `Lv ${level} · Zap ${zap}` : `Lv ${level}`);
    this.drawRails();
    this.updateLook();
  }

  /** Fully mended at the start of every wave. */
  onWaveStart(): void {
    this.planks = this.stats.durability;
    this.regenTimer = 0;
    this.updateLook();
  }

  tick(dtMs: number): void {
    this.clock += dtMs;
    this.mend(dtMs);

    for (const [r, ms] of this.cooldowns) {
      if (ms - dtMs <= 0 || !r.active) this.cooldowns.delete(r);
      else this.cooldowns.set(r, ms - dtMs);
    }

    // Electric rails hum (flicker).
    if (this.electrified && this.planks > 0) {
      const a = 0.75 + 0.25 * Math.sin(this.clock / 35) * Math.sin(this.clock / 90);
      for (const g of this.rails) g.setAlpha(a);
    }

    if (this.planks <= 0) return;
    for (const r of this.ctx.raccoons()) {
      if (!r.isAlive || r.mode !== 'walking' || this.cooldowns.has(r)) continue;
      const d = Phaser.Math.Distance.Between(this.cx, this.cy, r.x, r.y);
      if (d > this.stats.radius || d < this.stats.radius - TOUCH_DEPTH) continue;
      this.bounce(r, d);
      if (this.planks <= 0) break;
    }
  }

  private mend(dtMs: number): void {
    if (this.planks >= this.stats.durability) return;
    this.regenTimer += dtMs;
    if (this.regenTimer >= this.stats.regenMs) {
      this.regenTimer = 0;
      this.planks += 1;
      this.updateLook();
    }
  }

  private bounce(r: Raccoon, dist: number): void {
    const { effects } = this.ctx;
    this.planks -= 1;
    this.cooldowns.set(r, BOUNCE_COOLDOWN_MS);
    this.wobbleNearestPost(r.x, r.y);

    // Electrified: maybe zap it for 1 hit (that knocks a normal raccoon right off).
    if (Math.random() < this.stats.zapChance) {
      effects.zap(r.x, r.y);
      GameAudio.play(SFX.zap);
      this.ctx.hitRaccoon(r);
    }

    if (r.isAlive) {
      r.shove((r.x - this.cx) / dist, (r.y - this.cy) / dist, this.stats.push);
      GameAudio.play(SFX.boing);
    }

    if (this.planks <= 0 && this.clock - this.lastDownMsgAt > 6000) {
      this.lastDownMsgAt = this.clock;
      effects.word(this.cx, this.cy - this.stats.radius - 20, 'FENCE DOWN!', '#ff9a5a');
    }
    this.updateLook();
  }

  /** Show fewer pickets as the fence takes damage; dim the rails when it's broken. */
  private updateLook(): void {
    const max = Math.max(1, this.stats.durability);
    const standing = Math.ceil((Phaser.Math.Clamp(this.planks, 0, max) / max) * PICKETS);
    const broken = PICKETS - standing;
    this.breakOrder.forEach((postIndex, i) => this.posts[postIndex].setVisible(i >= broken));
    const railAlpha = this.planks > 0 ? 1 : 0.35;
    for (const g of this.rails) g.setAlpha(railAlpha);
  }

  private drawRails(): void {
    // Wood normally; bright yellow when electrified.
    const fill = this.electrified ? 0xffe14d : 0xc9a87a;
    const outline = this.electrified ? 0x7a5a00 : 0x4a3a2a;
    this.rails.forEach((g, i) => {
      const a = this.posts[i];
      const b = this.posts[i + 1];
      g.clear();
      for (const h of RAIL_HEIGHTS) {
        g.lineStyle(10, outline);
        g.lineBetween(a.x, a.y - h, b.x, b.y - h);
        g.lineStyle(5, fill);
        g.lineBetween(a.x, a.y - h, b.x, b.y - h);
      }
    });
  }

  private wobbleNearestPost(x: number, y: number): void {
    let best = this.posts[0];
    let bestD = Infinity;
    for (const p of this.posts) {
      const d = Phaser.Math.Distance.Squared(x, y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    this.ctx.scene.tweens.add({ targets: best, angle: { from: -12, to: 12 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => best.setAngle(0) });
  }
}
