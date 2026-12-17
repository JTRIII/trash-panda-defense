import type Phaser from 'phaser';
import type { EffectsSystem } from '../../systems/EffectsSystem';
import type { Raccoon } from '../Raccoon';
import type { TrashCan } from '../TrashCan';

/**
 * What every defense gets from the game. Defenses don't know about scoring,
 * sound or trash; they just report "I hit this raccoon" and GameScene does the rest.
 */
export interface DefenseContext {
  scene: Phaser.Scene;
  can: TrashCan;
  effects: EffectsSystem;
  /** All raccoons currently in play (including ones flying away; check `isAlive`). */
  raccoons(): readonly Raccoon[];
  /** A defense hit a raccoon for 1 damage (like a tap). */
  hitRaccoon(r: Raccoon): void;
  /** A defense knocked a raccoon straight off, whatever its HP (Guard Dog). */
  scareRaccoon(r: Raccoon): void;
}

/** Common shape of all defenses, so DefenseSystem can treat them the same. */
export interface Defense {
  /** Apply a new level (after buying an upgrade). */
  setLevel(level: number): void;
  /** Called every frame while the game is running. */
  tick(dtMs: number): void;
  /** Optional: a new wave is starting. */
  onWaveStart?(): void;
}

/** Helper: is this point on screen (so turrets don't shoot raccoons still off-screen)? */
export function isOnScreen(x: number, y: number, width: number, height: number): boolean {
  return x > 0 && x < width && y > 0 && y < height;
}

/** Little "Lv 3" badge shown under each defense. */
export function levelBadge(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, '', {
      fontFamily: '"Arial Black", sans-serif',
      fontSize: '18px',
      color: '#ffffff',
      backgroundColor: '#00000088',
      padding: { x: 6, y: 2 },
      resolution: 2,
    })
    .setOrigin(0.5);
}
