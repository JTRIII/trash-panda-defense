import Phaser from 'phaser';
import { generatePlaceholderTextures, loadAssetFiles } from '../assets/AssetLoader';
import { SCENES } from '../config/gameConfig';
import { Ads } from '../services/AdService';
import { Purchases } from '../services/PurchaseService';
import { GameAudio } from '../services/AudioService';
import { Music } from '../services/MusicService';
import { SaveManager } from '../services/SaveManager';

/**
 * First scene to run: loads art, loads the save, starts services,
 * then jumps to the main menu.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.preload);
  }

  preload(): void {
    loadAssetFiles(this);
  }

  async create(): Promise<void> {
    generatePlaceholderTextures(this);
    GameAudio.init(this.game);
    Music.init(this.game);
    await Promise.all([SaveManager.init(), Ads.init(), Purchases.init()]);
    this.scene.start(SCENES.menu);
  }
}
