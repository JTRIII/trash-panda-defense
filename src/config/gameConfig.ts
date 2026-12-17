/**
 * Screen-level constants shared by every scene.
 *
 * The game is designed on a fixed 720x1280 portrait "canvas". Phaser's scale
 * manager stretches that to fit any screen (see main.ts), so all positions in
 * the code can use these numbers no matter what device you're on.
 */
export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

/** Scene keys in one place, so a typo becomes a compile error instead of a silent bug. */
export const SCENES = {
  preload: 'Preload',
  menu: 'MainMenu',
  game: 'Game',
  gameOver: 'GameOver',
  waveShop: 'WaveShop',
  shop: 'Shop',
  store: 'Store',
  settings: 'Settings',
  pause: 'Pause',
  daily: 'Daily',
  house: 'House',
} as const;
