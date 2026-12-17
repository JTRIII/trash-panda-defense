import Phaser from 'phaser';
import { BALANCE, RACCOON_TYPES, type AreaDef, type RaccoonKind, type SpawnRule } from '../config/balance';

const W = BALANCE.waves;

/** Everything about one wave, worked out when it starts. */
export interface WaveInfo {
  wave: number;
  total: number;
  speedMult: number;
  gapMs: number;
  /** Chance (0-1) that the next spawn is a group arriving together. */
  groupChance: number;
  /** Types appearing for the first time this wave (for the "NEW!" hint). */
  newKinds: RaccoonKind[];
  /** True if a Big Boss comes in this wave. */
  boss: boolean;
  /** The boss's HP (it grows with each boss in the run). 0 when there's no boss. */
  bossHp: number;
}

/**
 * Decides *how many* raccoons each wave has, *which kinds*, and *when*
 * each one spawns. It doesn't create raccoons itself; GameScene asks it
 * "anything to spawn this frame?" and hands the answer to SpawnSystem.
 */
export class WaveManager {
  wave = 0;
  info: WaveInfo | null = null;

  private queue: RaccoonKind[] = [];
  private timer = 0;
  /** The area's spawn rules, as a list. */
  private rules: { kind: RaccoonKind; rule: SpawnRule }[];

  constructor(private area: AreaDef) {
    this.rules = (Object.entries(area.types) as [RaccoonKind, SpawnRule][]).map(([kind, rule]) => ({ kind, rule }));
  }

  /** Builds the next wave's spawn list and returns its details. */
  startNextWave(): WaveInfo {
    this.wave += 1;
    const w = this.wave;

    // Harder areas play as if they were a few waves further along.
    const d = w + this.area.difficulty;
    const total = Math.min(W.maxCount, W.baseCount + W.countPerWave * (d - 1));
    const boss = w % W.bossEvery === 0;
    const bossNumber = w / W.bossEvery; // 1st boss, 2nd boss, …
    const info: WaveInfo = {
      wave: w,
      total: total + (boss ? 1 : 0),
      speedMult: Math.min(W.maxSpeedMult, 1 + W.speedPerWave * (d - 1)),
      gapMs: Math.max(W.minGapMs, W.startGapMs * Math.pow(W.gapMultPerWave, d - 1)),
      groupChance: Math.min(W.maxGroupChance, W.groupChancePerWave * (d - 1)),
      newKinds: this.rules.filter((r) => r.rule.unlockWave === w && w > 1).map((r) => r.kind),
      boss,
      bossHp: boss
        ? Math.round(RACCOON_TYPES.boss.hp * (1 + W.bossHpGrowth * (bossNumber - 1)) * (1 + this.area.difficulty * 0.05))
        : 0,
    };

    this.queue = this.buildQueue(w, total, info.newKinds);
    // The boss arrives in the middle of the wave, so there's a crowd around it.
    if (boss) this.queue.splice(Math.floor(this.queue.length / 2), 0, 'boss');
    this.timer = W.firstSpawnDelayMs;
    this.info = info;
    return info;
  }

  /**
   * Call every frame while the wave is running.
   * Returns the raccoon kinds to spawn right now (usually none, sometimes a group).
   */
  update(dtMs: number, aliveCount: number): RaccoonKind[] {
    if (!this.info || this.queue.length === 0) return [];
    this.timer -= dtMs;
    if (this.timer > 0 || aliveCount >= W.maxAlive) return [];

    let count = 1;
    if (Math.random() < this.info.groupChance) count = Phaser.Math.Between(W.groupMin, W.groupMax);
    count = Math.min(count, this.queue.length, W.maxAlive - aliveCount);

    // A group buys a slightly longer breather afterwards, so waves don't end too fast.
    const jitter = 1 + Phaser.Math.FloatBetween(-W.gapJitter, W.gapJitter);
    this.timer = this.info.gapMs * jitter * (1 + 0.5 * (count - 1));
    return this.queue.splice(0, count);
  }

  /** True once every raccoon in this wave has been spawned. */
  get doneSpawning(): boolean {
    return this.queue.length === 0;
  }

  /** How many are still waiting to spawn. */
  get remainingToSpawn(): number {
    return this.queue.length;
  }

  // -------------------------------------------------------------------------

  private buildQueue(w: number, total: number, newKinds: RaccoonKind[]): RaccoonKind[] {
    const queue: RaccoonKind[] = [];

    // Guarantee a few of any newly unlocked type so the player actually meets it.
    for (const kind of newKinds) {
      const rule = this.area.types[kind];
      for (let i = 0; i < (rule?.introCount ?? 0) && queue.length < total; i++) queue.push(kind);
    }

    // Fill the rest by weighted random choice among unlocked types.
    const pool = this.rules
      .filter((r) => r.rule.unlockWave <= w)
      .map((r) => ({ kind: r.kind, weight: r.rule.weight + r.rule.growthPerWave * (w - r.rule.unlockWave) }));
    while (queue.length < total) queue.push(weightedPick(pool));

    // Shuffle, but keep the very first raccoon a normal one so each wave starts gently.
    Phaser.Utils.Array.Shuffle(queue);
    const firstNormal = queue.indexOf('normal');
    if (firstNormal > 0) [queue[0], queue[firstNormal]] = [queue[firstNormal], queue[0]];
    return queue;
  }
}

function weightedPick(pool: { kind: RaccoonKind; weight: number }[]): RaccoonKind {
  const sum = pool.reduce((s, p) => s + p.weight, 0);
  let roll = Math.random() * sum;
  for (const p of pool) {
    roll -= p.weight;
    if (roll <= 0) return p.kind;
  }
  return pool[pool.length - 1].kind;
}
