import Phaser from 'phaser';
import type { HitResult, Raccoon } from '../entities/Raccoon';

export interface InputHandlers {
  onHit(raccoon: Raccoon, result: HitResult, x: number, y: number): void;
  onMiss(x: number, y: number): void;
}

/**
 * Turns taps/clicks into bonks.
 *
 * Instead of needing a pixel-perfect hit, a tap bonks the *closest* raccoon
 * whose hit circle (plus the Bonk Power radius) contains the tap point.
 * That's much friendlier on a small phone screen.
 */
export class InputSystem {
  enabled = true;

  constructor(
    scene: Phaser.Scene,
    private getRaccoons: () => readonly Raccoon[],
    private getBonkRadius: () => number,
    private handlers: InputHandlers,
  ) {
    // Pointer events cover mouse AND touch. Phaser removes this listener
    // automatically when the scene shuts down.
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown, this);
  }

  /** `overObjects` = interactive things under the finger (e.g. the pause button). */
  private handlePointerDown(pointer: Phaser.Input.Pointer, overObjects: Phaser.GameObjects.GameObject[]): void {
    if (!this.enabled) return;
    // Tapped a button: let the button handle it, don't bonk.
    if (overObjects.length > 0) return;
    const x = pointer.worldX;
    const y = pointer.worldY;
    const bonkRadius = this.getBonkRadius();

    let best: Raccoon | null = null;
    let bestDist = Infinity;
    for (const r of this.getRaccoons()) {
      if (!r.isAlive) continue;
      const d = Phaser.Math.Distance.Between(x, y, r.x, r.y);
      if (d <= r.hitRadius + bonkRadius && d < bestDist) {
        best = r;
        bestDist = d;
      }
    }

    if (best) {
      this.handlers.onHit(best, best.hit(), x, y);
    } else {
      this.handlers.onMiss(x, y);
    }
  }
}
