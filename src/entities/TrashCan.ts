import Phaser from 'phaser';
import { TEX } from '../assets/AssetLoader';
import { BALANCE } from '../config/balance';
import { HealthBar } from '../ui/HealthBar';

/**
 * The trash can you're defending.
 *
 * Events it emits (listen with `can.on('damaged', ...)`):
 *   - 'damaged'   (amount: number)  every time it takes a hit
 *   - 'destroyed' ()                when HP reaches 0 (again after a revive)
 */
export class TrashCan extends Phaser.GameObjects.Container {
  maxHp: number;
  hp: number;
  /** Incoming damage is multiplied by this (Locking Lid upgrade lowers it). */
  damageMultiplier = 1;
  readonly hitRadius = BALANCE.can.hitRadius;

  private art: Phaser.GameObjects.Image;
  private bar: HealthBar;
  private destroyedFlag = false;

  constructor(scene: Phaser.Scene, x: number, y: number, maxHp: number, texture: string) {
    super(scene, x, y);
    this.maxHp = maxHp;
    this.hp = maxHp;

    const shadow = scene.add.image(0, 84, TEX.shadow).setScale(1.9, 1.3).setAlpha(0.35);
    this.art = scene.add.image(0, 0, texture);
    this.bar = new HealthBar(scene, 0, 120);
    this.updateBar();

    this.add([shadow, this.art, this.bar]);
    // Depth = y so raccoons above the can are drawn behind it, ones below in front.
    this.setDepth(y);
    scene.add.existing(this);
  }

  get isDestroyed(): boolean {
    return this.destroyedFlag;
  }

  /** Raw damage from a raccoon; the Locking Lid reduction is applied here. Returns damage actually taken. */
  takeDamage(rawAmount: number): number {
    if (this.destroyedFlag) return 0;
    const amount = rawAmount * this.damageMultiplier;
    this.hp = Math.max(0, this.hp - amount);
    this.updateBar();

    // Flash red and wobble so you notice you're being robbed.
    this.art.setTint(0xff7777);
    this.scene.time.delayedCall(120, () => !this.destroyedFlag && this.art.active && this.art.clearTint());
    this.scene.tweens.add({
      targets: this.art,
      angle: Phaser.Math.Between(0, 1) ? 5 : -5,
      duration: 60,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    this.emit('damaged', amount);

    if (this.hp <= 0) {
      this.destroyedFlag = true;
      // Knocked over!
      this.scene.tweens.killTweensOf(this.art);
      this.art.setTint(0x777777);
      this.scene.tweens.add({ targets: this.art, angle: 80, y: 30, duration: 400, ease: 'Bounce.easeOut' });
      this.emit('destroyed');
    }
    return amount;
  }

  heal(amount: number): void {
    if (this.destroyedFlag) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.updateBar();
    this.art.setTint(0x88ff88);
    this.scene.time.delayedCall(200, () => this.art.active && this.art.clearTint());
  }

  /** Change max HP (Max Health upgrade). Raising it also adds the difference to current HP. */
  setMaxHp(newMax: number): void {
    const gained = newMax - this.maxHp;
    this.maxHp = newMax;
    this.hp = Phaser.Math.Clamp(this.hp + Math.max(0, gained), 0, newMax);
    this.updateBar();
  }

  /** Swap the picture (can tier upgrade). Does a little "boing" if it actually changed. */
  setLook(texture: string): void {
    if (this.art.texture.key === texture) return;
    this.art.setTexture(texture);
    if (this.destroyedFlag) return;
    this.art.setScale(1.3, 0.7);
    this.scene.tweens.add({ targets: this.art, scaleX: 1, scaleY: 1, duration: 500, ease: 'Elastic.easeOut' });
  }

  /** Stand back up with `hp` health (revive ad). */
  revive(hp: number): void {
    this.destroyedFlag = false;
    this.hp = Math.min(this.maxHp, hp);
    this.scene.tweens.killTweensOf(this.art);
    this.art.setAngle(0).setY(0).clearTint();
    this.art.setScale(1.3, 0.7);
    this.scene.tweens.add({ targets: this.art, scaleX: 1, scaleY: 1, duration: 400, ease: 'Elastic.easeOut' });
    this.updateBar();
  }

  private updateBar(): void {
    this.bar.setValue(this.hp, this.maxHp);
  }
}
