import Phaser from 'phaser';
import { AREAS, BALANCE, RACCOON_TYPES, type AreaId, type RaccoonKind } from '../config/balance';
import { SaveManager } from '../services/SaveManager';
import type { QuestState, QuestType } from '../types/SaveData';
import { Areas } from './Areas';

const D = BALANCE.dailies;

/** A reward: trash is in "trash units" (see trashUnit()). */
export interface Reward {
  trash?: number;
  marshmallows?: number;
  caps?: number;
}

/** Things that happen in a run that quests care about (sent by GameScene). */
export type QuestEvent =
  | { type: 'bonk'; kind: RaccoonKind }
  | { type: 'waveCleared'; area: AreaId; wave: number; noDamage: boolean }
  | { type: 'boss' }
  | { type: 'trash'; amount: number }
  | { type: 'catchBandit' };

/** "2026-12-17" for today (offset 0), yesterday (-1), etc., in the player's time zone. */
function dayKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Short plural nicknames so quest titles fit on one line. */
const NICKNAMES: Partial<Record<RaccoonKind, string>> = {
  speedy: 'Speedies',
  chonky: 'Chonkies',
  sneaky: 'Sneakies',
  bandit: 'Bandits',
  mama: 'Mamas',
  helmet: 'Hard Hats',
  ninja: 'Ninjas',
};

const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

/** What the player has seen so far: used to pick quests they can actually do. */
interface QuestContext {
  best: number;
  areas: AreaId[];
  kinds: RaccoonKind[];
}

/**
 * The quest pool. Each day, 3 different types are picked at random (the same
 * 3 for everyone on the same day and progress level). Targets grow with your
 * best wave so quests stay a bit of a stretch.
 */
const TEMPLATES: Record<QuestType, {
  available: (c: QuestContext) => boolean;
  make: (c: QuestContext, rnd: Phaser.Math.RandomDataGenerator) => Pick<QuestState, 'target' | 'kind' | 'area'>;
}> = {
  bonk: { available: () => true, make: (c) => ({ target: roundTo(100 + 8 * c.best, 10) }) },
  bonkKind: {
    available: (c) => c.kinds.length > 0,
    make: (c, rnd) => {
      const kind = rnd.pick(c.kinds);
      const base: Partial<Record<RaccoonKind, number>> = { mama: 5, chonky: 12, helmet: 12, ninja: 12, bandit: 10 };
      return { kind, target: roundTo((base[kind] ?? 25) + c.best * 0.4, 5) };
    },
  },
  waves: { available: () => true, make: (c) => ({ target: 8 + Math.round(c.best / 4) }) },
  reachWave: { available: () => true, make: (c) => ({ target: Math.max(5, Math.round(c.best * 0.7)) }) },
  boss: { available: (c) => c.best >= 10, make: (c) => ({ target: c.best >= 30 ? 2 : 1 }) },
  trash: { available: () => true, make: (c) => ({ target: roundTo(200 + 40 * c.best, 50) }) },
  noDamage: { available: () => true, make: () => ({ target: 3 }) },
  catchBandit: { available: (c) => c.kinds.includes('bandit'), make: () => ({ target: 3 }) },
  areaWaves: {
    available: (c) => c.areas.length > 1,
    make: (c, rnd) => ({ area: rnd.pick(c.areas.filter((a) => a !== 'backyard')), target: 5 }),
  },
};

/**
 * Daily login streak + 3 daily quests.
 *
 * Streak: claim once per calendar day. Claiming on consecutive days moves you
 * along a 7-day reward track (day 7 is the big one). Miss a day → back to day 1.
 *
 * Quests: progress comes from QuestEvents that GameScene sends while you play.
 * Progress is saved quietly (no disk write per bonk) and written with the next
 * normal save, e.g. at the end of each wave.
 */
export const Dailies = {
  // ---------------------------------------------------------------------------
  // Login streak
  // ---------------------------------------------------------------------------

  canClaimStreak(): boolean {
    return SaveManager.data.daily.lastClaimDay !== dayKey();
  },

  /**
   * Which day of the 7-day track (1-7) today is: the one you can claim, or the
   * one you already claimed today.
   */
  streakDay(): number {
    const d = SaveManager.data.daily;
    if (d.lastClaimDay === dayKey()) return ((d.streak - 1) % D.streak.length) + 1;
    if (d.lastClaimDay === dayKey(-1)) return (d.streak % D.streak.length) + 1;
    return 1; // first claim, or missed a day
  },

  /** Days in a row claimed so far (shown as "5-day streak!"). */
  streakLength(): number {
    const d = SaveManager.data.daily;
    const alive = d.lastClaimDay === dayKey() || d.lastClaimDay === dayKey(-1);
    return alive ? d.streak : 0;
  },

  claimStreak(): Reward | null {
    if (!this.canClaimStreak()) return null;
    const day = this.streakDay();
    const reward = D.streak[day - 1];
    const keepsGoing = SaveManager.data.daily.lastClaimDay === dayKey(-1);
    SaveManager.update((d) => {
      d.daily.streak = keepsGoing ? d.daily.streak + 1 : 1;
      d.daily.lastClaimDay = dayKey();
    });
    this.give(reward);
    return reward;
  },

  // ---------------------------------------------------------------------------
  // Quests
  // ---------------------------------------------------------------------------

  /** Today's quests (rolls new ones the first time it's called on a new day). */
  quests(): readonly QuestState[] {
    this.ensureToday();
    return SaveManager.data.daily.quests;
  },

  /** Rolls a fresh set of 3 quests if the day changed. */
  ensureToday(): void {
    const today = dayKey();
    if (SaveManager.data.daily.questDay === today) return;
    const ctx = this.context();
    // Seeded by the date, so reopening the game on the same day gives the same quests.
    const rnd = new Phaser.Math.RandomDataGenerator([today]);
    const types = rnd.shuffle((Object.keys(TEMPLATES) as QuestType[]).filter((t) => TEMPLATES[t].available(ctx)));
    const quests: QuestState[] = types.slice(0, 3).map((type) => ({
      type,
      ...TEMPLATES[type].make(ctx, rnd),
      progress: 0,
      claimed: false,
    }));
    SaveManager.update((d) => {
      d.daily.questDay = today;
      d.daily.quests = quests;
      d.daily.bonusClaimed = false;
    });
  },

  /** Short description that fits on one line, e.g. "Bonk 15 Chonkies". */
  title(q: QuestState): string {
    const t = q.target;
    switch (q.type) {
      case 'bonk':
        return `Bonk ${t} raccoons`;
      case 'bonkKind':
        return `Bonk ${t} ${NICKNAMES[q.kind!] ?? RACCOON_TYPES[q.kind!].name}`;
      case 'waves':
        return `Clear ${t} waves`;
      case 'reachWave':
        return `Beat wave ${t}`;
      case 'boss':
        return t === 1 ? 'Defeat a Big Boss' : `Defeat ${t} Big Bosses`;
      case 'trash':
        return `Earn ${t} trash`;
      case 'noDamage':
        return `${t} perfect waves`;
      case 'catchBandit':
        return `Stop ${t} thieves`;
      case 'areaWaves':
        return `${Areas.get(q.area!).name}: ${t} waves`;
    }
  },

  /** Extra hint shown under the title for quests that need explaining. */
  hint(q: QuestState): string {
    switch (q.type) {
      case 'reachWave':
        return 'in any area';
      case 'noDamage':
        return "can doesn't get hit";
      case 'catchBandit':
        return 'bonk Bandits carrying trash';
      default:
        return '';
    }
  },

  isDone(q: QuestState): boolean {
    return q.progress >= q.target;
  },

  /** Every quest pays this. */
  questReward(): Reward {
    return { trash: 1, marshmallows: D.questMarshmallows };
  },

  claimQuest(index: number): Reward | null {
    const q = this.quests()[index];
    if (!q || q.claimed || !this.isDone(q)) return null;
    SaveManager.update((d) => {
      d.daily.quests[index].claimed = true;
    });
    const reward = this.questReward();
    this.give(reward);
    return reward;
  },

  canClaimBonus(): boolean {
    const qs = this.quests();
    return !SaveManager.data.daily.bonusClaimed && qs.length > 0 && qs.every((q) => q.claimed);
  },

  claimBonus(): Reward | null {
    if (!this.canClaimBonus()) return null;
    SaveManager.update((d) => {
      d.daily.bonusClaimed = true;
    });
    this.give(D.bonus);
    return D.bonus;
  },

  /** For the red dot on the menu button. */
  hasSomethingToClaim(): boolean {
    return this.canClaimStreak() || this.quests().some((q) => !q.claimed && this.isDone(q)) || this.canClaimBonus();
  },

  /**
   * GameScene reports what happened. Returns the titles of quests that just got
   * finished, so the game can cheer.
   */
  track(e: QuestEvent): string[] {
    this.ensureToday();
    const finished: string[] = [];
    SaveManager.update((d) => {
      for (const q of d.daily.quests) {
        if (this.isDone(q)) continue;
        const before = q.progress;
        switch (e.type) {
          case 'bonk':
            if (q.type === 'bonk' || (q.type === 'bonkKind' && q.kind === e.kind)) q.progress += 1;
            break;
          case 'waveCleared':
            if (q.type === 'waves') q.progress += 1;
            if (q.type === 'reachWave') q.progress = Math.max(q.progress, e.wave);
            if (q.type === 'noDamage' && e.noDamage) q.progress += 1;
            if (q.type === 'areaWaves' && q.area === e.area) q.progress += 1;
            break;
          case 'boss':
            if (q.type === 'boss') q.progress += 1;
            break;
          case 'trash':
            if (q.type === 'trash') q.progress += e.amount;
            break;
          case 'catchBandit':
            if (q.type === 'catchBandit') q.progress += 1;
            break;
        }
        q.progress = Math.min(q.progress, q.target);
        if (before < q.target && this.isDone(q)) finished.push(this.title(q));
      }
    }, false);
    return finished;
  },

  /** Milliseconds until midnight (when new quests and the next streak day arrive). */
  msUntilTomorrow(): number {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return midnight.getTime() - now.getTime();
  },

  // ---------------------------------------------------------------------------
  // Rewards
  // ---------------------------------------------------------------------------

  /** One "trash unit": grows with your best wave so rewards stay useful. */
  trashUnit(): number {
    return D.trashUnitBase + D.trashUnitPerWave * SaveManager.data.bestWave;
  },

  /** e.g. "+650 trash  +3 marshmallows" (plain text, for labels). */
  describe(r: Reward): string[] {
    const parts: string[] = [];
    if (r.trash) parts.push(`${r.trash * this.trashUnit()} trash`);
    if (r.marshmallows) parts.push(`${r.marshmallows} marshmallows`);
    if (r.caps) parts.push(`${r.caps} Golden Cap${r.caps > 1 ? 's' : ''}`);
    return parts;
  },

  give(r: Reward): void {
    SaveManager.update((d) => {
      d.trash += (r.trash ?? 0) * this.trashUnit();
      d.marshmallows += r.marshmallows ?? 0;
      d.goldenCaps += r.caps ?? 0;
    });
  },

  context(): QuestContext {
    const areas = AREAS.filter((a) => Areas.isUnlocked(a.id)).map((a) => a.id);
    const kinds = new Set<RaccoonKind>();
    for (const id of areas) {
      const best = Areas.best(id);
      for (const [kind, rule] of Object.entries(Areas.get(id).types)) {
        if (kind !== 'normal' && rule && best >= rule.unlockWave) kinds.add(kind as RaccoonKind);
      }
    }
    return { best: Math.max(5, SaveManager.data.bestWave), areas, kinds: [...kinds] };
  },
};
