import Phaser from 'phaser';
import { BALANCE, RACCOON_TYPES, type RaccoonKind } from '../config/balance';
import { GAME_WIDTH } from '../config/gameConfig';
import { Raccoon, type RaccoonOptions } from '../entities/Raccoon';
import type { TrashCan } from '../entities/TrashCan';

type Edge = 'left' | 'right' | 'top';
const EDGES: Edge[] = ['left', 'right', 'top'];

/**
 * Knows *where* and *how* to create raccoons.
 * Deciding *when* and *which kind* is the WaveManager's job.
 */
export class SpawnSystem {
  constructor(
    private scene: Phaser.Scene,
    private target: TrashCan,
  ) {}

  /** A new raccoon just off a random screen edge. `opts.speedMult` comes from the wave. */
  spawn(kind: RaccoonKind, opts: RaccoonOptions = {}): Raccoon {
    const { x, y } = this.randomEdgePoint();
    return this.spawnAt(kind, x, y, opts);
  }

  /** A new raccoon at an exact spot (e.g. babies popping out of a Mama). */
  spawnAt(kind: RaccoonKind, x: number, y: number, opts: RaccoonOptions = {}): Raccoon {
    return new Raccoon(this.scene, x, y, RACCOON_TYPES[kind], this.target, opts);
  }

  /** A random point just off the left, right or top edge of the screen. */
  private randomEdgePoint(): { x: number; y: number } {
    const s = BALANCE.spawn;
    const edge = Phaser.Utils.Array.GetRandom(EDGES) as Edge;
    switch (edge) {
      case 'left':
        return { x: -s.edgeMargin, y: Phaser.Math.Between(s.sideMinY, s.sideMaxY) };
      case 'right':
        return { x: GAME_WIDTH + s.edgeMargin, y: Phaser.Math.Between(s.sideMinY, s.sideMaxY) };
      case 'top':
        return { x: Phaser.Math.Between(s.topMinX, s.topMaxX), y: -s.edgeMargin };
    }
  }
}
