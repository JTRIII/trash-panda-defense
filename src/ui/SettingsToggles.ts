import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { Music } from '../services/MusicService';
import { SaveManager } from '../services/SaveManager';
import { Button } from './Button';

/**
 * The Sound and Music on/off buttons. Used by both the Settings screen and the
 * in-game Pause menu so they always behave the same.
 */
export function createSettingsToggles(scene: Phaser.Scene, x: number, y: number, gap = 140): void {
  const opts = { width: 480, height: 104, fontSize: 40 };

  const sound = new Button(scene, x, y, '', () => {
    SaveManager.update((d) => {
      d.settings.sound = !d.settings.sound;
    });
    refresh();
  }, opts);

  const music = new Button(scene, x, y + gap, '', () => {
    SaveManager.update((d) => {
      d.settings.music = !d.settings.music;
    });
    Music.refreshSetting();
    refresh();
  }, opts);

  function refresh(): void {
    const s = SaveManager.data.settings;
    sound.setLabel(s.sound ? 'Sound: ON' : 'Sound: OFF', s.sound ? ICON.soundOn : ICON.soundOff).setAlpha(s.sound ? 1 : 0.6);
    music.setLabel(s.music ? 'Music: ON' : 'Music: OFF', ICON.music).setAlpha(s.music ? 1 : 0.6);
  }
  refresh();
}
