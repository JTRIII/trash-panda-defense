import { BALANCE, DEFENSE_IDS, type DefenseId } from '../config/balance';
import type { Defense, DefenseContext } from '../entities/defenses/Defense';
import { Fence } from '../entities/defenses/Fence';
import { GuardDog } from '../entities/defenses/GuardDog';
import { Slingshot } from '../entities/defenses/Slingshot';
import { Sprinkler } from '../entities/defenses/Sprinkler';
import { Upgrades } from './Upgrades';

/**
 * Builds the defenses the player owns and keeps them in sync with the shop.
 * Call `sync()` at the start of a run and after any purchase; call `tick()` every frame.
 */
export class DefenseSystem {
  private built = new Map<DefenseId, Defense>();

  constructor(private ctx: DefenseContext) {}

  sync(): void {
    for (const id of DEFENSE_IDS) {
      const level = Upgrades.level(id);
      if (level <= 0) continue;
      const existing = this.built.get(id);
      if (existing) {
        existing.setLevel(level);
      } else {
        const created = this.create(id, level);
        if (created) this.built.set(id, created);
      }
    }
  }

  /** A new wave is starting (e.g. the fence gets fully mended). */
  onWaveStart(): void {
    for (const d of this.built.values()) d.onWaveStart?.();
  }

  tick(dtMs: number): void {
    for (const d of this.built.values()) d.tick(dtMs);
  }

  /** Builds the object for a defense. Returns null for upgrades that only change another defense. */
  private create(id: DefenseId, level: number): Defense | null {
    const c = BALANCE.defenses;
    switch (id) {
      case 'slingshot':
        return new Slingshot(this.ctx, c.slingshot.x, c.slingshot.y, level);
      case 'sprinkler':
        return new Sprinkler(this.ctx, c.sprinkler.x, c.sprinkler.y, level);
      case 'guardDog':
        return new GuardDog(this.ctx, c.guardDog.x, c.guardDog.y, level);
      case 'fence':
        return new Fence(this.ctx, level);
      case 'electrify':
        // Electrify is an upgrade for the Fence: the Fence reads its level in
        // setLevel(), which sync() calls on every purchase.
        return null;
    }
  }
}
