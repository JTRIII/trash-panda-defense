import Phaser from 'phaser';
import type { RaccoonKind } from '../config/balance';

/**
 * ★ ALL ART & SOUND LOADING LIVES HERE ★
 *
 * The rest of the game only ever refers to textures by the keys below
 * (TEX, RACCOON_TEX, CAN_TEX, ICON). Nothing else knows about file names.
 *
 * The art is original SVG drawings in /public/art/ (made for this game, so
 * no licence or credit is needed). SVGs are turned into normal textures at
 * load time, at the pixel size listed in ART_FILES.
 *
 * To swap in different art later (e.g. from an artist), either overwrite the
 * .svg file with the same name, or point the entry at a .png and load it with
 * scene.load.image instead.
 *
 * Sounds: placeholder sounds are synthesized in SynthSounds.ts; load a real
 * file here under the same SFX key and it wins.
 */

export const TEX = {
  can: 'can',
  shadow: 'shadow',
  spark: 'spark',
  star: 'star',
  // Defenses
  slingshot: 'slingshot',
  pebble: 'pebble',
  sprinkler: 'sprinkler',
  dog: 'dog',
  fencePost: 'fence_post',
  /** The Hard Hat raccoon's helmet, when it flies off. */
  helmet: 'helmet',
} as const;

/** One picture per raccoon type. */
export const RACCOON_TEX: Record<RaccoonKind, string> = {
  normal: 'raccoon_normal',
  speedy: 'raccoon_speedy',
  chonky: 'raccoon_chonky',
  sneaky: 'raccoon_sneaky',
  bandit: 'raccoon_bandit',
  mama: 'raccoon_mama',
  baby: 'raccoon_baby',
  helmet: 'raccoon_helmet',
  ninja: 'raccoon_ninja',
  boss: 'raccoon_boss',
};

/**
 * Raccoon pictures are designed to be shown this wide at scale 1.
 * Some are loaded bigger (the boss is shown at 2x, so it gets a sharper texture);
 * Raccoon.ts divides by this so every type still ends up the right size.
 */
export const RACCOON_ART_WIDTH = 119;

/** Trash can tiers (see BALANCE.canTiers). */
export const CAN_TEX = {
  grocery: 'can_grocery',
  bag: 'can_bag',
  heavyBag: 'can_heavybag',
  kitchen: 'can_kitchen',
  wheelie: 'can_wheelie',
  metal: TEX.can,
  steel: 'can_steel',
  dumpster: 'can_dumpster',
  armored: 'can_armored',
} as const;

/** Small pictures used in text, buttons and shop rows. */
export const ICON = {
  trash: 'icon_trash',
  marshmallow: 'icon_marshmallow',
  heart: 'icon_heart',
  hammer: 'icon_hammer',
  magnet: 'icon_magnet',
  lock: 'icon_lock',
  wrench: 'icon_wrench',
  tv: 'icon_tv',
  gear: 'icon_gear',
  soundOn: 'icon_sound_on',
  soundOff: 'icon_sound_off',
  music: 'icon_music',
  bin: 'icon_bin',
  pause: 'icon_pause',
  play: 'icon_play',
  fence: 'icon_fence',
  bolt: 'icon_bolt',
  cap: 'icon_cap',
  gift: 'icon_gift',
  house: 'icon_house',
  // Reuse bigger art as icons too.
  raccoon: RACCOON_TEX.normal,
  slingshot: TEX.slingshot,
  sprinkler: TEX.sprinkler,
  dog: TEX.dog,
} as const;

/** Which way the dog art faces. The code flips it to look where it's running. */
export const DOG_ART_FACES_LEFT = true;

/**
 * Which way the raccoon art faces. The code flips the sprite so the raccoon
 * looks where it's walking; set this to match your art when you swap it in.
 */
export const RACCOON_ART_FACES_LEFT = true;

/** Icons are drawn at 64x64 but loaded bigger so they stay sharp when shown large. */
const ICON_PX = 96;

/** texture key → [file in /public/art/, width px, height px] */
const ART_FILES: Record<string, [string, number, number]> = {
  [RACCOON_TEX.normal]: ['raccoon-normal.svg', 119, 110],
  [RACCOON_TEX.speedy]: ['raccoon-speedy.svg', 119, 110],
  [RACCOON_TEX.chonky]: ['raccoon-chonky.svg', 119, 110],
  [RACCOON_TEX.sneaky]: ['raccoon-sneaky.svg', 119, 110],
  [RACCOON_TEX.bandit]: ['raccoon-bandit.svg', 119, 110],
  [RACCOON_TEX.mama]: ['raccoon-mama.svg', 150, 139],
  [RACCOON_TEX.baby]: ['raccoon-baby.svg', 119, 110],
  [RACCOON_TEX.helmet]: ['raccoon-helmet.svg', 128, 118],
  [RACCOON_TEX.ninja]: ['raccoon-ninja.svg', 119, 110],
  [RACCOON_TEX.boss]: ['raccoon-boss.svg', 250, 232],
  [TEX.helmet]: ['helmet.svg', 128, 64],
  [TEX.dog]: ['dog.svg', 96, 88],
  [TEX.slingshot]: ['slingshot.svg', 80, 100],
  [TEX.pebble]: ['pebble.svg', 20, 20],
  [TEX.sprinkler]: ['sprinkler.svg', 80, 80],
  [TEX.fencePost]: ['fence-post.svg', 24, 56],
  [CAN_TEX.bag]: ['can-bag.svg', 150, 180],
  [CAN_TEX.kitchen]: ['can-kitchen.svg', 150, 180],
  [CAN_TEX.metal]: ['can-metal.svg', 150, 180],
  [CAN_TEX.dumpster]: ['can-dumpster.svg', 200, 170],
  [CAN_TEX.grocery]: ['can-grocery.svg', 150, 180],
  [CAN_TEX.heavyBag]: ['can-heavybag.svg', 150, 180],
  [CAN_TEX.wheelie]: ['can-wheelie.svg', 150, 180],
  [CAN_TEX.steel]: ['can-steel.svg', 150, 180],
  [CAN_TEX.armored]: ['can-armored.svg', 200, 170],
  [ICON.trash]: ['icon-trash.svg', ICON_PX, ICON_PX],
  [ICON.marshmallow]: ['icon-marshmallow.svg', ICON_PX, ICON_PX],
  [ICON.heart]: ['icon-heart.svg', ICON_PX, ICON_PX],
  [ICON.hammer]: ['icon-hammer.svg', ICON_PX, ICON_PX],
  [ICON.magnet]: ['icon-magnet.svg', ICON_PX, ICON_PX],
  [ICON.lock]: ['icon-lock.svg', ICON_PX, ICON_PX],
  [ICON.wrench]: ['icon-wrench.svg', ICON_PX, ICON_PX],
  [ICON.tv]: ['icon-tv.svg', ICON_PX, ICON_PX],
  [ICON.gear]: ['icon-gear.svg', ICON_PX, ICON_PX],
  [ICON.soundOn]: ['icon-sound-on.svg', ICON_PX, ICON_PX],
  [ICON.soundOff]: ['icon-sound-off.svg', ICON_PX, ICON_PX],
  [ICON.music]: ['icon-music.svg', ICON_PX, ICON_PX],
  [ICON.bin]: ['icon-bin.svg', ICON_PX, ICON_PX],
  [ICON.pause]: ['icon-pause.svg', ICON_PX, ICON_PX],
  [ICON.play]: ['icon-play.svg', ICON_PX, ICON_PX],
  [ICON.fence]: ['icon-fence.svg', ICON_PX, ICON_PX],
  [ICON.bolt]: ['icon-bolt.svg', ICON_PX, ICON_PX],
  [ICON.cap]: ['icon-cap.svg', ICON_PX, ICON_PX],
  [ICON.gift]: ['icon-gift.svg', ICON_PX, ICON_PX],
  [ICON.house]: ['icon-house.svg', ICON_PX, ICON_PX],
};

/** Called from PreloadScene.preload(): queues every art (and audio) file. */
export function loadAssetFiles(scene: Phaser.Scene): void {
  for (const [key, [file, width, height]] of Object.entries(ART_FILES)) {
    scene.load.svg(key, `art/${file}`, { width, height });
  }
  // Real sound files would go here, e.g.:
  //   scene.load.audio(SFX.bonk, 'assets/bonk.mp3');   (import SFX from './SynthSounds')
}

/** Called from PreloadScene.create(): builds the few simple textures drawn in code. */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  makeShadowTexture(scene);
  makeSparkTexture(scene);
  makeStarTexture(scene);
}

// ---------------------------------------------------------------------------
// Simple shapes that are easier to draw in code than as files
// ---------------------------------------------------------------------------

/** Soft oval shadow drawn under characters. */
function makeShadowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX.shadow)) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x000000, 1);
  g.fillEllipse(45, 14, 90, 28);
  g.generateTexture(TEX.shadow, 90, 28);
  g.destroy();
}

/** Small white dot used for impact particles (tinted at runtime). */
function makeSparkTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX.spark)) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0xffffff);
  g.fillCircle(8, 8, 8);
  g.generateTexture(TEX.spark, 16, 16);
  g.destroy();
}

/** Cartoon star for the "bonk" burst. */
function makeStarTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX.star)) return;
  const size = 48;
  const c = size / 2;
  const points: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? c - 2 : c * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    points.push(new Phaser.Geom.Point(c + Math.cos(a) * r, c + Math.sin(a) * r));
  }
  const g = scene.make.graphics({}, false);
  g.fillStyle(0xffe14d);
  g.fillPoints(points, true);
  g.lineStyle(3, 0xd48a00);
  g.strokePoints(points, true);
  g.generateTexture(TEX.star, size, size);
  g.destroy();
}
