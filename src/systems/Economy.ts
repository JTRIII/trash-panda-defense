import { SaveManager } from '../services/SaveManager';

/**
 * Tracks trash earned during a run.
 *
 * Trash earned while playing is "pending" and gets *banked* into the save
 * at the end of each wave and at game over. (Writing the save on every single
 * bonk would work too, but banking in chunks is kinder to slow storage.)
 */
export class Economy {
  /** Earned this whole run. */
  runTrash = 0;
  /** Earned in the current wave. */
  waveTrash = 0;
  /** Earned but not yet written to the save. */
  private pending = 0;
  /** Leftover fraction from Trash Magnet bonuses (e.g. 1.15 → 1 now, 0.15 carried). */
  private fraction = 0;

  /** `getMultiplier` = Trash Magnet bonus times the area's bonus. */
  constructor(private getMultiplier: () => number) {}

  /** Trash the player can see: saved + not yet banked. */
  get wallet(): number {
    return SaveManager.data.trash + this.pending;
  }

  /** Award trash for a bonk. Returns how many whole pieces were actually given. */
  earn(base: number): number {
    const raw = base * this.getMultiplier() + this.fraction;
    const whole = Math.floor(raw);
    this.fraction = raw - whole;
    this.add(whole);
    return whole;
  }

  /** Award an exact amount (no multiplier), e.g. the "double wave trash" ad reward. */
  add(amount: number): void {
    this.runTrash += amount;
    this.waveTrash += amount;
    this.pending += amount;
  }

  /**
   * A Bandit grabbed some trash. Takes it from this run's unbanked trash first,
   * then from the saved total. Returns how much was actually taken.
   */
  steal(amount: number): number {
    const taken = Math.min(amount, this.wallet);
    if (taken <= 0) return 0;
    const fromPending = Math.min(taken, this.pending);
    this.pending -= fromPending;
    const fromSave = taken - fromPending;
    if (fromSave > 0) {
      SaveManager.update((d) => {
        d.trash -= fromSave;
      });
    }
    return taken;
  }

  /** Got stolen trash back (bonked the Bandit before it escaped). Not counted as "earned". */
  recover(amount: number): void {
    this.pending += amount;
  }

  startWave(): void {
    this.waveTrash = 0;
  }

  /** Write pending trash to the save. */
  bank(): void {
    if (this.pending <= 0) return;
    const amount = this.pending;
    this.pending = 0;
    SaveManager.update((d) => {
      d.trash += amount;
    });
  }
}
