import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { SFX } from '../assets/SynthSounds';
import { GameAudio } from '../services/AudioService';
import { Marshmallows } from '../systems/Marshmallows';
import { IconText } from './IconText';

/**
 * Small "[marshmallow] 120 [+]" pill for the top-left corner of menus.
 * Tapping it opens the marshmallow store.
 */
export class MarshmallowBadge extends Phaser.GameObjects.Container {
  private label: IconText;

  constructor(scene: Phaser.Scene, x: number, y: number, onTap: () => void) {
    super(scene, x, y);
    const bg = scene.add.graphics();
    bg.fillStyle(0x000000, 0.45);
    bg.fillRoundedRect(0, -34, 220, 68, 34);
    this.label = new IconText(scene, 18, 0, ICON.marshmallow, '', 36, '#ffe4f0', 'left');
    const plus = scene.add.circle(186, 0, 22, 0x3fae5a).setStrokeStyle(4, 0x23733a);
    const plusText = scene.add
      .text(186, -1, '+', { fontFamily: '"Arial Black", sans-serif', fontSize: '34px', color: '#ffffff', resolution: 2 })
      .setOrigin(0.5);
    // An invisible zone over the pill catches taps.
    const hit = scene.add.zone(110, 0, 220, 68).setInteractive({ useHandCursor: true });
    this.add([bg, this.label, plus, plusText, hit]);
    hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      GameAudio.play(SFX.click);
      onTap();
    });
    scene.add.existing(this);
    this.refresh();
  }

  refresh(): this {
    this.label.setText(`${Marshmallows.balance()}`);
    return this;
  }
}
