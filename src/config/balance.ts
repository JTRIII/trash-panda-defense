/**
 * ★ BALANCE CONFIG ★
 *
 * Every number that affects how the game *plays* lives in this file.
 * Want raccoons faster? The can tougher? Tweak here; no other file should
 * need to change. (Times are in milliseconds, speeds in pixels per second.)
 */

import { CAN_TEX, ICON, TEX } from '../assets/AssetLoader';

// ---------------------------------------------------------------------------
// Raccoon types
// ---------------------------------------------------------------------------

export type RaccoonKind = 'normal' | 'speedy' | 'chonky' | 'sneaky' | 'bandit' | 'mama' | 'baby' | 'helmet' | 'ninja' | 'boss';

export interface RaccoonDef {
  kind: RaccoonKind;
  /** Shown when this type first appears in a run. */
  name: string;
  hint: string;
  /** Taps needed to knock it off. */
  hp: number;
  /** Walking speed in px/second. */
  speed: number;
  /** Damage dealt to the can on each attack. */
  damage: number;
  /** Time between attacks once it reaches the can. */
  attackIntervalMs: number;
  /** Visual size multiplier (1 = normal). Also scales the hit area. */
  scale: number;
  /** 1 = fully visible, lower = see-through. */
  alpha: number;
  /** Optional colour tint (0xRRGGBB) to tell types apart. */
  tint?: number;
  /** Base trash reward for knocking it off. */
  trash: number;
  /** Hit-circle radius in px before scaling. */
  radius: number;

  // --- Special abilities (all optional) ---------------------------------
  /** Thief: instead of biting, grabs trash (base + perWave * wave) and runs off with it. */
  steals?: { base: number; perWave: number };
  /** When knocked off, this many raccoons of `kind` pop out and keep coming. */
  spawnsOnKnock?: { kind: RaccoonKind; count: number };
  /** Wears a helmet: the first hit must be a tap. Pebbles and zaps just bounce off it. */
  helmet?: boolean;
  /** Teleports `distance` px closer every `everyMs` (with a puff of smoke). */
  blink?: { everyMs: number; distance: number };
  /** Boss: big HP bar, can't be scared off in one go, and shrugs off most shoves. */
  boss?: boolean;
  /** Fraction (0-1) of every shove it ignores. Heavy raccoons barely budge. */
  shoveResist?: number;
}

export const RACCOON_TYPES: Record<RaccoonKind, RaccoonDef> = {
  normal: {
    kind: 'normal',
    name: 'Raccoon',
    hint: 'Tap to bonk!',
    hp: 1,
    speed: 115,
    damage: 1,
    attackIntervalMs: 1000,
    scale: 1,
    alpha: 1,
    trash: 1,
    radius: 42,
  },
  // When each type starts appearing is set in BALANCE.waves.types below.
  speedy: {
    kind: 'speedy',
    name: 'Speedy Raccoon',
    hint: 'Fast but fragile!',
    hp: 1,
    speed: 210,
    damage: 1,
    attackIntervalMs: 700,
    scale: 0.8,
    alpha: 1,
    trash: 1,
    radius: 42,
  },
  chonky: {
    kind: 'chonky',
    name: 'Chonky Raccoon',
    hint: 'Takes 3 bonks. Bites hard!',
    hp: 3,
    speed: 70,
    damage: 3,
    attackIntervalMs: 1200,
    scale: 1.45,
    alpha: 1,
    trash: 3,
    radius: 42,
  },
  sneaky: {
    kind: 'sneaky',
    name: 'Sneaky Raccoon',
    hint: 'Hard to spot. Look closely!',
    hp: 1,
    speed: 125,
    damage: 1,
    attackIntervalMs: 1000,
    scale: 1,
    alpha: 0.3,
    trash: 2,
    radius: 42,
  },
  bandit: {
    kind: 'bandit',
    name: 'Bandit Raccoon',
    hint: 'Steals your trash! Bonk it before it escapes.',
    hp: 1,
    speed: 140,
    damage: 0,
    attackIntervalMs: 1000,
    scale: 1,
    alpha: 1,
    trash: 2,
    radius: 42,
    steals: { base: 5, perWave: 1 },
  },
  mama: {
    kind: 'mama',
    name: 'Mama Raccoon',
    hint: 'Bonk her and her babies scatter!',
    hp: 2,
    speed: 90,
    damage: 2,
    attackIntervalMs: 1000,
    scale: 1.2,
    alpha: 1,
    trash: 2,
    radius: 42,
    spawnsOnKnock: { kind: 'baby', count: 3 },
  },
  /** Only appears when a Mama is knocked off (not in any area's spawn list). */
  baby: {
    kind: 'baby',
    name: 'Baby Raccoon',
    hint: 'Tiny and quick!',
    hp: 1,
    speed: 170,
    damage: 1,
    attackIntervalMs: 800,
    scale: 0.55,
    alpha: 1,
    trash: 1,
    // Bigger than the picture so the tiny babies are still easy to tap.
    radius: 60,
  },
  helmet: {
    kind: 'helmet',
    name: 'Hard Hat Raccoon',
    hint: 'Pebbles and zaps bounce off. Tap the hat off!',
    hp: 2,
    speed: 105,
    damage: 2,
    attackIntervalMs: 1000,
    scale: 1.05,
    alpha: 1,
    trash: 2,
    radius: 42,
    helmet: true,
  },
  ninja: {
    kind: 'ninja',
    name: 'Ninja Raccoon',
    hint: 'Teleports closer. Be quick!',
    hp: 1,
    speed: 115,
    damage: 1,
    attackIntervalMs: 900,
    scale: 0.95,
    alpha: 1,
    trash: 3,
    radius: 42,
    blink: { everyMs: 1700, distance: 150 },
  },
  boss: {
    kind: 'boss',
    name: 'Big Boss Raccoon',
    hint: 'Keep bonking!',
    // Grows each time a boss shows up in a run (see BALANCE.waves.bossHpGrowth).
    hp: 15,
    speed: 45,
    damage: 6,
    attackIntervalMs: 1400,
    scale: 2.1,
    alpha: 1,
    trash: 30,
    radius: 42,
    boss: true,
    shoveResist: 0.75,
  },
};

// ---------------------------------------------------------------------------
// Everything else
// ---------------------------------------------------------------------------

export const BALANCE = {
  /** The trash can you're defending. */
  /** Base HP comes from the can tier (BALANCE.canTiers below). */
  can: {
    /** Raccoons stop and attack when they get this close to the can's centre. */
    hitRadius: 70,
  },

  /** Tapping. */
  bonk: {
    /** Extra px of forgiveness around each raccoon's hit circle (the Bonk Power upgrade adds to this). */
    baseRadius: 16,
  },

  /** Where raccoons appear (just off-screen). */
  spawn: {
    edgeMargin: 70,
    /** Left/right spawns pick a random height in this range. */
    sideMinY: 200,
    sideMaxY: 860,
    /** Top spawns pick a random x in this range. */
    topMinX: 80,
    topMaxX: 640,
  },

  /**
   * Waves. For difficulty `d` = wave number + the area's `difficulty` (see AREAS):
   *   raccoons = baseCount + countPerWave * (d - 1)            (capped at maxCount)
   *   speed    = type speed * (1 + speedPerWave * (d - 1))     (capped at maxSpeedMult)
   *   gap      = startGapMs * gapMultPerWave ^ (d - 1)         (floored at minGapMs)
   *   group chance = groupChancePerWave * (d - 1)              (capped at maxGroupChance)
   */
  waves: {
    baseCount: 8,
    countPerWave: 5,
    maxCount: 120,
    speedPerWave: 0.07,
    maxSpeedMult: 2.2,
    startGapMs: 900,
    gapMultPerWave: 0.85,
    minGapMs: 150,
    /**
     * Groups: instead of one raccoon, sometimes 2-4 arrive at the same moment
     * from different sides. This is what makes tapping alone not enough.
     */
    groupChancePerWave: 0.08,
    maxGroupChance: 0.6,
    groupMin: 2,
    groupMax: 4,
    /** Trash for clearing a wave: base + perWave * wave (before the area's trash bonus). */
    clearBonusBase: 2,
    clearBonusPerWave: 1,
    /** Each gap is randomly stretched/shrunk by up to this fraction so spawns feel less robotic. */
    gapJitter: 0.35,
    /** Delay before the first raccoon of a wave appears (after the banner). */
    firstSpawnDelayMs: 400,
    /** Never more than this many raccoons on screen at once (waits if reached). */
    maxAlive: 40,
    /** Pause after the last raccoon is bonked before the between-wave shop opens. */
    shopDelayMs: 900,
    /** How long the "Wave X" banner shows before raccoons start coming. */
    bannerMs: 1500,
    /** Every Nth wave has a Big Boss in the middle of it. */
    bossEvery: 10,
    /** Each boss in the same run has this much more HP than the last (0.5 = +50%). */
    bossHpGrowth: 0.5,
    // Which raccoon types appear depends on the area: see AREAS at the bottom of this file.
  },

  /** The "fly off-screen" arc when a raccoon is knocked away. */
  knockback: {
    minVx: 450,
    maxVx: 750,
    minVy: 800,
    maxVy: 1100,
    gravity: 2200,
    /** Spin speed in radians/second. */
    minSpin: 10,
    maxSpin: 18,
    /** How far a multi-tap raccoon (Chonky) stumbles back when hit but not knocked off. */
    hurtPushback: 22,
  },

  /** Juice. */
  effects: {
    bonkShakeMs: 90,
    bonkShakeIntensity: 0.006,
    canHitShakeMs: 60,
    canHitShakeIntensity: 0.003,
    gameOverShakeMs: 450,
    gameOverShakeIntensity: 0.02,
    /** Tiny freeze when you bonk a raccoon off, which makes hits feel punchier. 0 = off. */
    hitStopMs: 45,
    /**
     * ...but only when the screen is calm: with a crowd and fast tapping, back-to-back
     * freezes feel like lag. No hit-stop above this many raccoons, and at most one per cooldown.
     */
    hitStopMaxRaccoons: 6,
    hitStopCooldownMs: 300,
    /** At most this many floating "+1" / "BONK!" texts on screen at once (keeps phones smooth). */
    maxFloatingTexts: 14,
    /** Red screen-edge warning when the can drops below this fraction of max HP. */
    lowHpWarningFraction: 0.3,
  },

  /**
   * Permanent upgrades bought with trash. Price for the next level:
   *   cost = baseCost * costGrowth ^ currentLevel   (rounded)
   * perLevel is what each level adds (its unit depends on the upgrade; see comments).
   */
  upgrades: {
    /**
     * The can itself. Each level is the next tier in BALANCE.canTiers; the price
     * comes from that list, so baseCost/costGrowth/perLevel are unused here.
     * maxLevel must be (number of tiers - 1).
     */
    canTier: { icon: CAN_TEX.kitchen, name: 'Trash Can', baseCost: 0, costGrowth: 1, maxLevel: 8, perLevel: 0 },
    /** +perLevel (fraction) of the can tier's base HP, e.g. 0.1 = +10% per level. */
    maxHealth: { icon: ICON.heart, name: 'Max Health', baseCost: 15, costGrowth: 1.5, maxLevel: 10, perLevel: 0.1 },
    /** +perLevel px of tap reach around each raccoon. */
    bonkPower: { icon: ICON.hammer, name: 'Bonk Power', baseCost: 20, costGrowth: 1.55, maxLevel: 10, perLevel: 6 },
    /** +perLevel (fraction) trash per raccoon, e.g. 0.15 = +15%. */
    trashMagnet: { icon: ICON.magnet, name: 'Trash Magnet', baseCost: 30, costGrowth: 1.6, maxLevel: 10, perLevel: 0.15 },
    /** -perLevel (fraction) damage taken, e.g. 0.06 = 6% less. */
    lockingLid: { icon: ICON.lock, name: 'Locking Lid', baseCost: 25, costGrowth: 1.55, maxLevel: 10, perLevel: 0.06 },
  },

  /**
   * Defenses: bought (level 1) and upgraded with trash, like upgrades.
   * Each sits at a fixed spot (x, y) around the can.
   * Per-level stats: value * multPerLevel ^ (level - 1)  or  value + perLevel * (level - 1).
   */
  defenses: {
    slingshot: {
      icon: ICON.slingshot,
      name: 'Slingshot',
      description: 'Shoots the nearest raccoon',
      baseCost: 40,
      costGrowth: 1.6,
      maxLevel: 8,
      x: 215,
      y: 1010,
      fireIntervalMs: 1500,
      fireIntervalMultPerLevel: 0.86,
      range: 520,
      rangePerLevel: 25,
      pebbleSpeed: 1100,
    },
    sprinkler: {
      icon: ICON.sprinkler,
      name: 'Sprinkler',
      description: 'Sprays raccoons off the can',
      baseCost: 50,
      costGrowth: 1.6,
      maxLevel: 8,
      x: 505,
      y: 1010,
      intervalMs: 5000,
      intervalMultPerLevel: 0.9,
      /** Raccoons within this distance of the *can* get sprayed. */
      radius: 240,
      radiusPerLevel: 15,
      /** How far each spray shoves them (px). */
      push: 170,
      pushPerLevel: 15,
    },
    guardDog: {
      icon: ICON.dog,
      name: 'Guard Dog',
      description: 'Patrols and chases raccoons',
      baseCost: 60,
      costGrowth: 1.65,
      maxLevel: 8,
      /** Patrols left/right between these x values at height y. */
      x: 360,
      y: 860,
      patrolMinX: 170,
      patrolMaxX: 550,
      /** Only chases raccoons within this distance of the can. */
      leash: 480,
      speed: 150,
      speedPerLevel: 15,
      /** After scaring a raccoon, the dog rests this long before it can scare another. */
      restMs: 1800,
      restMultPerLevel: 0.88,
      touchRadius: 40,
    },
    fence: {
      icon: ICON.fence,
      name: 'Fence',
      description: 'Bounces raccoons back',
      baseCost: 70,
      costGrowth: 1.6,
      maxLevel: 8,
      /** The fence is an arc of pickets this far from the can. */
      radius: 250,
      /** How many raccoons it can bounce before it's broken... */
      durability: 10,
      durabilityPerLevel: 3,
      /** ...and how long it takes to fix one picket again (during a wave). Fully fixed between waves. */
      regenMs: 3000,
      regenMultPerLevel: 0.9,
      /** How far a bounce shoves a raccoon (px). */
      push: 200,
      pushPerLevel: 10,
    },
    /** Not a separate object: an upgrade for the Fence. Each bounce may zap the raccoon (1 hit). */
    electrify: {
      icon: ICON.bolt,
      name: 'Electrify',
      description: 'Fence zaps raccoons too',
      /** Can only be bought once you own this defense. */
      requires: 'fence',
      baseCost: 120,
      costGrowth: 1.7,
      maxLevel: 5,
      zapChance: 0.3,
      zapChancePerLevel: 0.15,
    },
  },

  /**
   * Trash can tiers, bought one after another as the "Trash Can" upgrade.
   * baseHp replaces the old fixed starting HP; Max Health levels add on top.
   */
  canTiers: [
    { name: 'Grocery Bag', texture: CAN_TEX.grocery, baseHp: 10, cost: 0 },
    { name: 'Trash Bag', texture: CAN_TEX.bag, baseHp: 18, cost: 25 },
    { name: 'Heavy-Duty Bag', texture: CAN_TEX.heavyBag, baseHp: 28, cost: 60 },
    { name: 'Kitchen Can', texture: CAN_TEX.kitchen, baseHp: 40, cost: 130 },
    { name: 'Wheelie Bin', texture: CAN_TEX.wheelie, baseHp: 55, cost: 250 },
    { name: 'Metal Can', texture: CAN_TEX.metal, baseHp: 75, cost: 450 },
    { name: 'Locked Steel Can', texture: CAN_TEX.steel, baseHp: 100, cost: 800 },
    { name: 'Dumpster', texture: CAN_TEX.dumpster, baseHp: 135, cost: 1400 },
    { name: 'Armored Dumpster', texture: CAN_TEX.armored, baseHp: 180, cost: 2400 },
  ],

  /** Repair: bought between waves only. Price grows each time you use it in the same run. */
  repair: {
    icon: ICON.wrench,
    baseCost: 8,
    costGrowthPerUse: 1.5,
    /** Heals this fraction of max HP per purchase. */
    healFraction: 0.4,
  },

  /**
   * Marshmallows: the premium currency. Bought with real money (PurchaseService),
   * or earned from optional ads. Spent on "new trash bag" revives and trash crates.
   */
  marshmallows: {
    /** "New trash bag" revive on Game Over: full HP. Costs this much... */
    reviveCost: 15,
    /** ...multiplied by this for each one already used in the same run (15, 30, 60…). */
    reviveCostGrowth: 2,
    reviveHpFraction: 1,
    /** Every Nth wave cleared, the between-wave ad offer gives marshmallows instead of double trash. */
    waveAdEvery: 3,
    waveAdReward: 3,
    /** Store: "watch an ad for free marshmallows", limited per day. */
    storeAdReward: 3,
    storeAdsPerDay: 5,
    /** Trade marshmallows for trash in the store. */
    crates: [
      { name: 'Trash Crate', marshmallows: 10, trash: 250 },
      { name: 'Trash Truckload', marshmallows: 40, trash: 1200 },
    ],
  },

  /** Monetization hooks (all go through AdService). */
  ads: {
    /** Revive restores this fraction of max HP (once per run). */
    reviveHpFraction: 0.5,
    /** Show an interstitial on every Nth game over. */
    interstitialEveryNGameOvers: 3,
  },

  /** Pause between the can breaking and the Game Over screen. */
  gameOverDelayMs: 1600,

  /** Hard Hat raccoon: the helmet flies off when tapped. */
  helmetPopSpeed: 700,

  /**
   * Prestige ("Move House"). Once you get far enough, you can move to a new
   * house: trash, upgrades and defenses reset, but you earn Golden Bottle Caps
   * to spend on perks that are kept forever. Areas you've unlocked stay unlocked.
   */
  prestige: {
    /**
     * Your best "house wave" must be at least this to move.
     * House wave = wave reached + the area's difficulty (so Campground wave 15 counts as 25).
     */
    minHouseWave: 25,
    /** Caps earned for moving = floor(houseWave² / capsDivisor). 25 → 6, 40 → 16, 60 → 36. */
    capsDivisor: 100,
    /** Perks bought with caps. Price of the next level = baseCost * costGrowth^level. */
    perks: {
      luckyFinds: { icon: ICON.trash, name: 'Lucky Finds', baseCost: 2, costGrowth: 1.45, maxLevel: 20, perLevel: 0.2 },
      toughCan: { icon: ICON.heart, name: 'Tough Can', baseCost: 2, costGrowth: 1.45, maxLevel: 20, perLevel: 0.1 },
      strongArms: { icon: ICON.hammer, name: 'Strong Arms', baseCost: 3, costGrowth: 1.6, maxLevel: 8, perLevel: 4 },
      goodBoy: { icon: TEX.dog, name: 'Good Boy Training', baseCost: 3, costGrowth: 1.6, maxLevel: 10, perLevel: 0.08 },
      coupons: { icon: ICON.magnet, name: 'Coupon Clipper', baseCost: 4, costGrowth: 1.7, maxLevel: 10, perLevel: 0.04 },
      nestEgg: { icon: ICON.house, name: 'Nest Egg', baseCost: 2, costGrowth: 1.8, maxLevel: 8, perLevel: 250 },
    },
  },

  /** Daily login streak and daily quests. */
  dailies: {
    /**
     * Rewards for day 1..7 of a login streak (then it starts over at day 1).
     * `trash` is in "trash units", which grow with your best wave (see trashUnit).
     * Missing a day resets the streak to day 1.
     */
    streak: [
      { trash: 1 },
      { marshmallows: 3 },
      { trash: 2 },
      { marshmallows: 5 },
      { trash: 3 },
      { caps: 1 },
      { marshmallows: 10, caps: 2 },
    ],
    /** One trash unit = trashUnitBase + trashUnitPerWave * (your best wave in any area). */
    trashUnitBase: 50,
    trashUnitPerWave: 15,
    /** Each finished quest pays 1 trash unit plus this many marshmallows. */
    questMarshmallows: 2,
    /** Bonus for finishing all three quests in a day. */
    bonus: { marshmallows: 5, caps: 1 },
  },
} as const;

// ---------------------------------------------------------------------------
// Areas (places you can play). Each one unlocks by beating a wave in the one before.
// ---------------------------------------------------------------------------

/**
 * How a raccoon type shows up in an area's waves.
 * From `unlockWave` on, its chance weight is: weight + growthPerWave * (w - unlockWave).
 * In the wave a type unlocks, at least `introCount` of them are guaranteed.
 */
export interface SpawnRule {
  unlockWave: number;
  weight: number;
  growthPerWave: number;
  introCount: number;
}

export type AreaId = 'backyard' | 'parkingLot' | 'campground';

export interface AreaDef {
  id: AreaId;
  name: string;
  /** One line shown in the area picker. */
  blurb: string;
  /** Beat this wave in that area to unlock this one (null = open from the start). */
  unlock: { area: AreaId; beatWave: number } | null;
  /** Multiplies all trash earned here (harder areas pay more). */
  trashMult: number;
  /**
   * How many waves "ahead" this area plays. 5 = wave 1 here is as busy and fast
   * as wave 6 in the Backyard. (Which raccoon types appear still follows `types`.)
   */
  difficulty: number;
  /** Raccoon types that show up here. Types not listed never appear (except babies from a Mama). */
  types: Partial<Record<RaccoonKind, SpawnRule>>;
}

export const AREAS: AreaDef[] = [
  {
    id: 'backyard',
    name: 'Backyard',
    blurb: 'Where it all begins',
    unlock: null,
    trashMult: 1,
    difficulty: 0,
    types: {
      normal: { unlockWave: 1, weight: 10, growthPerWave: 0, introCount: 0 },
      speedy: { unlockWave: 3, weight: 3, growthPerWave: 0.6, introCount: 3 },
      chonky: { unlockWave: 5, weight: 2, growthPerWave: 0.4, introCount: 2 },
      sneaky: { unlockWave: 7, weight: 2, growthPerWave: 0.5, introCount: 3 },
      mama: { unlockWave: 12, weight: 1.5, growthPerWave: 0.3, introCount: 1 },
    },
  },
  {
    id: 'parkingLot',
    name: 'Parking Lot',
    blurb: 'Bandits, hard hats, busier waves',
    unlock: { area: 'backyard', beatWave: 10 },
    trashMult: 1.5,
    difficulty: 5,
    types: {
      normal: { unlockWave: 1, weight: 10, growthPerWave: 0, introCount: 0 },
      speedy: { unlockWave: 2, weight: 3, growthPerWave: 0.6, introCount: 2 },
      bandit: { unlockWave: 3, weight: 2, growthPerWave: 0.3, introCount: 2 },
      chonky: { unlockWave: 4, weight: 2, growthPerWave: 0.4, introCount: 2 },
      helmet: { unlockWave: 6, weight: 2.5, growthPerWave: 0.5, introCount: 3 },
      sneaky: { unlockWave: 8, weight: 2, growthPerWave: 0.5, introCount: 2 },
      mama: { unlockWave: 11, weight: 1.5, growthPerWave: 0.3, introCount: 1 },
    },
  },
  {
    id: 'campground',
    name: 'Campground',
    blurb: 'Ninjas in the woods. Toughest yet!',
    unlock: { area: 'parkingLot', beatWave: 10 },
    trashMult: 2,
    difficulty: 10,
    types: {
      normal: { unlockWave: 1, weight: 10, growthPerWave: 0, introCount: 0 },
      speedy: { unlockWave: 2, weight: 3, growthPerWave: 0.6, introCount: 2 },
      ninja: { unlockWave: 3, weight: 2.5, growthPerWave: 0.5, introCount: 3 },
      chonky: { unlockWave: 4, weight: 2, growthPerWave: 0.4, introCount: 2 },
      mama: { unlockWave: 5, weight: 1.5, growthPerWave: 0.3, introCount: 1 },
      sneaky: { unlockWave: 7, weight: 2, growthPerWave: 0.5, introCount: 2 },
      bandit: { unlockWave: 8, weight: 2, growthPerWave: 0.3, introCount: 1 },
      helmet: { unlockWave: 9, weight: 2, growthPerWave: 0.4, introCount: 1 },
    },
  },
];

export type PerkId = keyof typeof BALANCE.prestige.perks;
export const PERK_IDS = Object.keys(BALANCE.prestige.perks) as PerkId[];

export type UpgradeId = keyof typeof BALANCE.upgrades;
export const UPGRADE_IDS = Object.keys(BALANCE.upgrades) as UpgradeId[];

export type DefenseId = keyof typeof BALANCE.defenses;
export const DEFENSE_IDS = Object.keys(BALANCE.defenses) as DefenseId[];

/** Anything sold in the shop. */
export type ShopItemId = UpgradeId | DefenseId;
