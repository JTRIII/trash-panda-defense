import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/gameConfig';
import { DailyScene } from './scenes/DailyScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { HouseScene } from './scenes/HouseScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { PauseScene } from './scenes/PauseScene';
import { PreloadScene } from './scenes/PreloadScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ShopScene } from './scenes/ShopScene';
import { StoreScene } from './scenes/StoreScene';
import { WaveShopScene } from './scenes/WaveShopScene';

/**
 * Entry point. Creates the Phaser game.
 *
 * Scale.FIT keeps the 720x1280 design resolution and scales it up/down to fit
 * whatever screen it's on (adding bars at the sides if the shape doesn't match).
 */
const game = new Phaser.Game({
  type: Phaser.AUTO, // WebGL if available, otherwise Canvas
  parent: 'game',
  backgroundColor: '#1b2a1a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  input: {
    activePointers: 3, // allow multi-finger tapping
  },
  // The first scene in the list starts automatically.
  // Order matters for overlays: scenes later in the list are drawn on top,
  // so WaveShop and GameOver come after Game.
  scene: [PreloadScene, MainMenuScene, ShopScene, StoreScene, SettingsScene, DailyScene, HouseScene, GameScene, WaveShopScene, PauseScene, GameOverScene],
});

// Handy for poking at the game from the browser console while learning: `window.game`
(window as unknown as { game: Phaser.Game }).game = game;
