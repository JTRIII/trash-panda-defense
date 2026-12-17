import Phaser from 'phaser';

const FADE_MS = 180;

/**
 * Fade the current scene to black, then start another scene.
 * The new scene should call `fadeIn(this)` in its create().
 */
export function goToScene(scene: Phaser.Scene, key: string, data?: object): void {
  const cam = scene.cameras.main;
  if (cam.fadeEffect.isRunning) return; // already leaving (double tap)
  cam.fadeOut(FADE_MS, 0, 0, 0);
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}

export function fadeIn(scene: Phaser.Scene): void {
  scene.cameras.main.fadeIn(FADE_MS, 0, 0, 0);
}
