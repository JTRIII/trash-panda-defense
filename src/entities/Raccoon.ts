import Phaser from 'phaser';
import { ICON, RACCOON_ART_FACES_LEFT, RACCOON_ART_WIDTH, RACCOON_TEX, TEX } from '../assets/AssetLoader';
import { BALANCE, type RaccoonDef } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig';
import { DEPTH } from '../ui/theme';
import type { TrashCan } from './TrashCan';

/**
 * A raccoon is a tiny state machine:
 *
 *   walking ──(reaches can)──▶ attacking
 *      ▲                          │
 *      └──(tapped, not dead)──────┘
 *   walking ──(thief reaches can)──▶ fleeing ──(runs off-screen)──▶ escaped
 *   any state ──(tapped, hp 0)──▶ knocked  (flies off-screen, then isGone = true)
 */
export type RaccoonMode = 'walking' | 'attacking' | 'fleeing' | 'knocked' | 'escaped';

/**
 * What happened when it got hit:
 * hurt = lost 1 HP but still coming, knocked = sent flying,
 * blocked = the helmet stopped it, ignored = it was already gone.
 */
export type HitResult = 'hurt' | 'knocked' | 'blocked' | 'ignored';

/** Who hit it. Some raccoons (Hard Hat) react differently to taps and defenses. */
export type HitSource = 'tap' | 'defense';

/** Events a raccoon emits (GameScene listens; see GameScene.addRaccoon). */
export const RACCOON_EVENTS = {
  /** A thief reached the can. GameScene takes the trash and sets `carrying`. */
  steal: 'steal',
  /** A thief made it off-screen with the trash. */
  escaped: 'escaped',
  /** A ninja teleported. Args: (fromX, fromY). */
  blink: 'blink',
} as const;

export interface RaccoonOptions {
  /** The wave's (and area's) speed multiplier. */
  speedMult?: number;
  /** Override the type's HP (bosses get tougher each time). */
  hp?: number;
}

export class Raccoon extends Phaser.GameObjects.Container {
  readonly def: RaccoonDef;
  mode: RaccoonMode = 'walking';
  hp: number;
  /** Starting HP (normally def.hp; bosses can have more). */
  readonly maxHp: number;
  /** Trash a thief is running off with (0 = nothing). */
  carrying = 0;
  /** Hard Hat raccoons: true until the helmet is tapped off. */
  private helmetOn: boolean;
  /** Set once it has flown off-screen; GameScene then destroys it. */
  isGone = false;

  private art: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  /** Little dots (or a health bar, for bosses) showing remaining hits. */
  private pips: Phaser.GameObjects.Image | null = null;
  /** Boss only: the red part of the health bar (cropped as HP drops). */
  private bossFill: Phaser.GameObjects.Image | null = null;
  /** Trash bag icon bobbing above a thief that's running away with your trash. */
  private loot: Phaser.GameObjects.Image | null = null;
  /** Ninja: ms until the next teleport. */
  private blinkTimer = 0;
  private target: TrashCan;
  private baseScale: number;
  /** Actual walking speed: the type's speed times the wave's speed multiplier. */
  private speed: number;
  private walkClock = Math.random() * 1000; // random so they don't all bob in sync
  private attackTimer = 0;
  // Flight physics (only used while knocked).
  private vx = 0;
  private vy = 0;
  private spin = 0;
  // Shove velocity (sprinkler). Slows down quickly; while it's strong the raccoon slides instead of walking.
  private shoveVx = 0;
  private shoveVy = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, def: RaccoonDef, target: TrashCan, opts: RaccoonOptions = {}) {
    super(scene, x, y);
    this.def = def;
    this.maxHp = opts.hp ?? def.hp;
    this.hp = this.maxHp;
    this.helmetOn = !!def.helmet;
    this.target = target;
    this.speed = def.speed * (opts.speedMult ?? 1);
    if (def.blink) this.blinkTimer = def.blink.everyMs * Phaser.Math.FloatBetween(0.5, 1);

    // Shadow size follows the *drawn* size (def.radius isn't always the picture's size).
    this.shadow = scene.add
      .image(0, 38 * def.scale, TEX.shadow)
      .setScale(def.scale)
      .setAlpha(0.3 * def.alpha); // sneaky raccoons get a faint shadow too
    this.art = scene.add.image(0, 0, RACCOON_TEX[def.kind]).setAlpha(def.alpha);
    this.baseScale = 1;
    this.fitArt();
    this.restoreTint();
    this.add([this.shadow, this.art]);

    // Hit dots for tough raccoons. (The Hard Hat's helmet *is* its extra hit, so no dots.)
    if (this.maxHp > 1 && !def.helmet) {
      if (def.boss) {
        // Health bar: a dark back plate plus a red fill we crop as HP drops.
        const y = -this.hitRadius - 24 + BOSS_BAR.h / 2;
        this.pips = scene.add.image(0, y, bossBarTexture(scene, 'back'));
        this.bossFill = scene.add.image(-BOSS_BAR.w / 2, y, bossBarTexture(scene, 'fill')).setOrigin(0, 0.5);
        this.add([this.pips, this.bossFill]);
      } else {
        this.pips = scene.add.image(0, -this.hitRadius - 14, pipTexture(scene, this.maxHp, this.hp));
        this.add(this.pips);
      }
      this.drawPips();
    }

    this.setDepth(y);
    scene.add.existing(this);
  }

  /** Radius used for tap detection (before the Bonk Power bonus). */
  get hitRadius(): number {
    return this.def.radius * this.def.scale;
  }

  /** Still in play (can be hit, counts toward "left"). */
  get isAlive(): boolean {
    return this.mode !== 'knocked' && this.mode !== 'escaped';
  }

  /** Called every frame by GameScene. `dtMs` is milliseconds since last frame. */
  tick(dtMs: number): void {
    if (this.isAlive && this.slide(dtMs / 1000)) return;
    switch (this.mode) {
      case 'walking':
        this.walk(dtMs);
        break;
      case 'attacking':
        this.attack(dtMs);
        break;
      case 'fleeing':
        this.flee(dtMs);
        break;
      case 'knocked':
        this.fly(dtMs / 1000);
        break;
    }
  }

  /** Hit for 1 damage, by a tap or by a defense. */
  hit(source: HitSource = 'tap'): HitResult {
    if (!this.isAlive) return 'ignored';

    if (this.helmetOn) {
      // Pebbles and zaps just bounce off the helmet; only a tap knocks it off.
      if (source !== 'tap') {
        this.squash(0.15);
        return 'blocked';
      }
      this.popHelmet();
    }

    this.hp -= 1;
    this.drawPips();

    if (this.hp > 0) {
      // Tough raccoon: squash, flash white, stumble back, and walk in again.
      this.squash();
      this.flashWhite();
      const { nx, ny } = this.directionFromCan();
      const push = BALANCE.knockback.hurtPushback * (1 - (this.def.shoveResist ?? 0));
      this.x += nx * push;
      this.y += ny * push;
      if (this.mode === 'attacking') this.mode = 'walking';
      return 'hurt';
    }

    this.knockOff();
    return 'knocked';
  }

  /**
   * Push it away (sprinkler). It slides `distance` px in direction (dirX, dirY)
   * and then starts walking back toward the can.
   */
  shove(dirX: number, dirY: number, distance: number): void {
    if (!this.isAlive) return;
    distance *= 1 - (this.def.shoveResist ?? 0); // bosses barely budge
    // With the friction used in slide(), starting speed = distance * FRICTION travels `distance` px.
    this.shoveVx = dirX * distance * Raccoon.SHOVE_FRICTION;
    this.shoveVy = dirY * distance * Raccoon.SHOVE_FRICTION;
    // A fleeing thief keeps fleeing after the shove; everyone else walks back in.
    if (this.mode === 'attacking') this.mode = 'walking';
    this.art.y = 0;
  }

  private static readonly SHOVE_FRICTION = 6;

  /** Applies shove movement. Returns true while sliding (normal behaviour is skipped). */
  private slide(dt: number): boolean {
    if (Math.abs(this.shoveVx) + Math.abs(this.shoveVy) < 20) return false;
    this.x += this.shoveVx * dt;
    this.y += this.shoveVy * dt;
    const decay = Math.exp(-Raccoon.SHOVE_FRICTION * dt);
    this.shoveVx *= decay;
    this.shoveVy *= decay;
    this.art.rotation = Math.sin(this.scene.time.now * 0.05) * 0.25; // flailing
    this.setDepth(this.y);
    return true;
  }

  /** Send it flying without the player tapping it (e.g. when the can is revived). */
  blastAway(): void {
    if (this.isAlive) this.knockOff();
  }

  /** A thief grabbed `amount` trash and is now running for it. */
  startFleeing(amount: number): void {
    this.carrying = amount;
    this.mode = 'fleeing';
    this.art.rotation = 0;
    if (amount > 0) {
      this.loot = this.scene.add.image(0, -this.hitRadius - 26, ICON.trash).setDisplaySize(44, 44);
      this.add(this.loot);
      this.scene.tweens.add({ targets: this.loot, y: this.loot.y - 8, duration: 160, yoyo: true, repeat: -1 });
    }
  }

  /** Little victory hop when the can falls (game over). */
  celebrate(): void {
    this.art.rotation = 0;
    this.scene.tweens.add({
      targets: this.art,
      y: -24,
      duration: 180,
      yoyo: true,
      repeat: -1,
      delay: Phaser.Math.Between(0, 250),
      ease: 'Quad.easeOut',
    });
  }

  // -------------------------------------------------------------------------
  // States
  // -------------------------------------------------------------------------

  private walk(dtMs: number): void {
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const dist = Math.hypot(dx, dy);
    const stopDist = this.target.hitRadius + this.hitRadius * 0.6;

    if (dist <= stopDist) {
      if (this.def.steals) {
        // Thieves don't bite: they ask GameScene to hand over the goods (see startFleeing).
        this.emit(RACCOON_EVENTS.steal, this);
        if (this.mode !== 'fleeing') this.startFleeing(0);
        return;
      }
      this.mode = 'attacking';
      // First bite comes a bit quicker than the rest.
      this.attackTimer = this.def.attackIntervalMs * 0.5;
      this.art.setRotation(0);
      this.art.y = 0;
      return;
    }

    if (this.def.blink && this.tryBlink(dtMs, dx, dy, dist, stopDist)) return;

    const step = Math.min(dist - stopDist, (this.speed * dtMs) / 1000);
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    this.faceTowards(dx);
    this.waddle(dtMs);
    this.setDepth(this.y);
  }

  /** Rock side to side and hop slightly while moving. */
  private waddle(dtMs: number): void {
    this.walkClock += dtMs;
    const phase = this.walkClock * 0.012 * (this.speed / 90);
    this.art.rotation = Math.sin(phase) * 0.12;
    this.art.y = -Math.abs(Math.sin(phase)) * 8;
  }

  /**
   * Ninja: every so often, vanish and reappear closer to the can (a bit to the side).
   * Only while on screen, so you always see it coming. Returns true if it teleported.
   */
  private tryBlink(dtMs: number, dx: number, dy: number, dist: number, stopDist: number): boolean {
    const blink = this.def.blink!;
    const onScreen = this.x > 40 && this.x < GAME_WIDTH - 40 && this.y > 130;
    if (!onScreen) return false;
    this.blinkTimer -= dtMs;
    const room = dist - stopDist - 20;
    if (this.blinkTimer > 0 || room < 60) return false;

    this.blinkTimer = blink.everyMs * Phaser.Math.FloatBetween(0.8, 1.2);
    const fromX = this.x;
    const fromY = this.y;
    const jump = Math.min(blink.distance, room);
    const side = Phaser.Math.FloatBetween(-60, 60); // sideways, so it's not a straight line
    this.x += (dx / dist) * jump + (-dy / dist) * side;
    this.y += (dy / dist) * jump + (dx / dist) * side;
    this.y = Math.max(this.y, 130);
    this.setDepth(this.y);
    this.emit(RACCOON_EVENTS.blink, fromX, fromY);

    // Pop back into view.
    const s = this.baseScale;
    this.scene.tweens.killTweensOf(this.art);
    this.art.setScale(s * 0.2);
    this.scene.tweens.add({ targets: this.art, scale: s, duration: 180, ease: 'Back.easeOut' });
    return true;
  }

  /** Thief running away from the can, toward the nearest edge, with the loot. */
  private flee(dtMs: number): void {
    const { nx, ny } = this.directionFromCan();
    // Mostly sideways/up: nobody escapes through the bottom of the screen.
    const dirY = Math.min(ny, -0.2);
    const len = Math.hypot(nx, dirY) || 1;
    const step = (this.speed * 1.25 * dtMs) / 1000;
    this.x += (nx / len) * step;
    this.y += (dirY / len) * step;
    this.faceTowards(nx);
    this.waddle(dtMs * 1.4);
    this.setDepth(this.y);

    const margin = 80;
    if (this.x < -margin || this.x > GAME_WIDTH + margin || this.y < -margin) {
      this.mode = 'escaped';
      this.isGone = true;
      this.emit(RACCOON_EVENTS.escaped, this);
    }
  }

  private attack(dtMs: number): void {
    this.attackTimer -= dtMs;
    if (this.attackTimer > 0) return;
    this.attackTimer += this.def.attackIntervalMs;
    this.target.takeDamage(this.def.damage);

    // Lunge toward the can.
    const { nx, ny } = this.directionFromCan();
    this.scene.tweens.add({
      targets: this.art,
      x: -nx * 16,
      y: -ny * 16,
      duration: 70,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private knockOff(): void {
    this.mode = 'knocked';
    const kb = BALANCE.knockback;

    // Fly away from the can, to the left or right.
    let side = Math.sign(this.x - this.target.x);
    if (Math.abs(this.x - this.target.x) < 20) side = Math.random() < 0.5 ? -1 : 1;
    this.vx = side * Phaser.Math.Between(kb.minVx, kb.maxVx);
    this.vy = -Phaser.Math.Between(kb.minVy, kb.maxVy);
    this.spin = side * Phaser.Math.FloatBetween(kb.minSpin, kb.maxSpin);

    this.setDepth(DEPTH.flying);
    this.art.setAlpha(1); // sneaky raccoons get revealed when bonked
    this.restoreTint();
    this.loot?.destroy();
    this.loot = null;
    this.scene.tweens.add({ targets: this.shadow, alpha: 0, duration: 120 });

    // Squash flat on impact → stretch as it launches → settle.
    const s = this.baseScale;
    this.scene.tweens.killTweensOf(this.art);
    this.art.setPosition(0, 0);
    this.art.setScale(s * 1.5, s * 0.55);
    this.scene.tweens.chain({
      targets: this.art,
      tweens: [
        { scaleX: s * 0.75, scaleY: s * 1.35, duration: 90, ease: 'Quad.easeOut' },
        { scaleX: s, scaleY: s, duration: 260, ease: 'Back.easeOut' },
      ],
    });
  }

  private fly(dt: number): void {
    this.vy += BALANCE.knockback.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.art.rotation += this.spin * dt;

    const margin = 200;
    if (this.y > GAME_HEIGHT + margin || this.x < -margin || this.x > GAME_WIDTH + margin) {
      this.isGone = true;
    }
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  /** Unit vector pointing from the can to this raccoon. */
  private directionFromCan(): { nx: number; ny: number } {
    const dx = this.x - this.target.x;
    const dy = this.y - this.target.y;
    const d = Math.hypot(dx, dy) || 1;
    return { nx: dx / d, ny: dy / d };
  }

  private faceTowards(dx: number): void {
    const movingRight = dx > 0;
    this.art.setFlipX(RACCOON_ART_FACES_LEFT ? movingRight : !movingRight);
  }

  /** Squish flat and spring back. `amount` 0.4 = a big squash, 0.15 = a little flinch. */
  private squash(amount = 0.4): void {
    const s = this.baseScale;
    this.scene.tweens.killTweensOf(this.art);
    this.art.x = 0;
    this.art.setScale(s * (1 + amount), s * (1 - amount));
    this.scene.tweens.add({ targets: this.art, scaleX: s, scaleY: s, duration: 220, ease: 'Back.easeOut' });
  }

  /**
   * Scale the picture so it's def.scale times the standard raccoon size,
   * whatever resolution its texture was loaded at.
   */
  private fitArt(): void {
    this.baseScale = (this.def.scale * RACCOON_ART_WIDTH) / this.art.width;
    this.art.setScale(this.baseScale);
  }

  /** Hard Hat: swap to the bare-headed picture and send the helmet spinning away. */
  private popHelmet(): void {
    this.helmetOn = false;
    this.art.setTexture(RACCOON_TEX.normal);
    this.fitArt();

    const helmet = this.scene.add
      .image(this.x, this.y - this.hitRadius * 0.6, TEX.helmet)
      .setScale(this.def.scale * 0.85)
      .setDepth(DEPTH.flying);
    const side = Math.random() < 0.5 ? -1 : 1;
    const v = BALANCE.helmetPopSpeed;
    this.scene.tweens.add({
      targets: helmet,
      x: helmet.x + side * v * 0.35,
      y: { value: helmet.y + 260, ease: 'Back.easeIn' },
      angle: side * 540,
      alpha: { value: 0, delay: 350 },
      duration: 650,
      onComplete: () => helmet.destroy(),
    });
  }

  /**
   * Updates the dots (or the boss bar) above the head.
   * These are plain images from cached textures, not Graphics: a Graphics object
   * re-draws all its circles every frame, which was a big source of lag with
   * lots of tough raccoons on screen.
   */
  private drawPips(): void {
    if (!this.pips) return;
    if (this.hp <= 0) {
      this.pips.setVisible(false);
      this.bossFill?.setVisible(false);
      return;
    }
    if (this.bossFill) {
      this.bossFill.setCrop(0, 0, (BOSS_BAR.w * this.hp) / this.maxHp, BOSS_BAR.h);
      return;
    }
    this.pips.setTexture(pipTexture(this.scene, this.maxHp, this.hp));
  }

  private flashWhite(): void {
    this.art.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active) this.restoreTint();
    });
  }

  private restoreTint(): void {
    if (this.def.tint !== undefined) this.art.setTint(this.def.tint);
    else this.art.clearTint();
  }
}

// ---------------------------------------------------------------------------
// Cached textures for the hit dots and boss bar. Each one is drawn once with a
// Graphics, baked into a texture, and then shared by every raccoon that needs it.

const PIP_SPACING = 22;
const PIP_OUTER = 9;
const PIP_INNER = 6;
const BOSS_BAR = { w: 170, h: 18, pad: 4 };

/** Texture showing `hp` filled dots out of `maxHp`, e.g. "pips_4_2". */
function pipTexture(scene: Phaser.Scene, maxHp: number, hp: number): string {
  const key = `pips_${maxHp}_${hp}`;
  if (scene.textures.exists(key)) return key;
  const w = (maxHp - 1) * PIP_SPACING + PIP_OUTER * 2;
  const h = PIP_OUTER * 2;
  const g = scene.make.graphics({}, false);
  for (let i = 0; i < maxHp; i++) {
    const x = PIP_OUTER + i * PIP_SPACING;
    g.fillStyle(0x1a1a1a, 0.8);
    g.fillCircle(x, PIP_OUTER, PIP_OUTER);
    if (i < hp) {
      g.fillStyle(0xff5a5a);
      g.fillCircle(x, PIP_OUTER, PIP_INNER);
    }
  }
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}

/** The boss health bar's dark back plate, or its full red fill. */
function bossBarTexture(scene: Phaser.Scene, part: 'back' | 'fill'): string {
  const key = `boss_bar_${part}`;
  if (scene.textures.exists(key)) return key;
  const { w, h, pad } = BOSS_BAR;
  const g = scene.make.graphics({}, false);
  if (part === 'back') {
    g.fillStyle(0x1a1a1a, 0.85);
    g.fillRoundedRect(0, 0, w + pad * 2, h + pad * 2, 8);
    g.generateTexture(key, w + pad * 2, h + pad * 2);
  } else {
    g.fillStyle(0xff5a5a);
    g.fillRoundedRect(0, 0, w, h, 6);
    g.generateTexture(key, w, h);
  }
  g.destroy();
  return key;
}
