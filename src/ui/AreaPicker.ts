import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { SFX } from '../assets/SynthSounds';
import type { AreaDef } from '../config/balance';
import { GameAudio } from '../services/AudioService';
import { Areas } from '../systems/Areas';
import { IconText } from './IconText';
import { COLORS, makeText } from './theme';

/**
 * "◀  Parking Lot  ▶" card on the main menu.
 * Shows each area's best wave and trash bonus, or what unlocks it.
 * Picking an unlocked area saves it; locked ones can be looked at but not played.
 */
export class AreaPicker extends Phaser.GameObjects.Container {
  private index: number;
  private nameText: IconText;
  private infoText: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private onChange: (area: AreaDef, unlocked: boolean) => void,
  ) {
    super(scene, x, y);
    const areas = Areas.all();
    this.index = Math.max(0, areas.indexOf(Areas.current()));

    const w = 470;
    const h = 120;
    const panel = scene.add.graphics();
    panel.fillStyle(0x000000, 0.45);
    panel.fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    this.nameText = new IconText(scene, 0, -20, null, '', 46, COLORS.text);
    this.infoText = makeText(scene, 0, 32, '', 26, COLORS.muted);
    this.add([panel, this.nameText, this.infoText]);
    this.add(this.makeArrow(-w / 2 - 50, -1));
    this.add(this.makeArrow(w / 2 + 50, 1));

    scene.add.existing(this);
    this.show();
  }

  get area(): AreaDef {
    return Areas.all()[this.index];
  }

  private step(dir: number): void {
    const n = Areas.all().length;
    this.index = (this.index + dir + n) % n;
    if (Areas.isUnlocked(this.area.id)) Areas.select(this.area.id);
    this.show();
    // Little slide so it feels like flipping through cards.
    this.nameText.x = dir * 40;
    this.scene.tweens.add({ targets: this.nameText, x: 0, duration: 160, ease: 'Quad.easeOut' });
  }

  private show(): void {
    const area = this.area;
    const unlocked = Areas.isUnlocked(area.id);
    if (unlocked) {
      this.nameText.setIcon(null).setColor(COLORS.text).setText(area.name);
      const best = Areas.best(area.id);
      const parts = [best > 0 ? `Best: wave ${best}` : area.blurb];
      if (area.trashMult !== 1) parts.push(`Trash x${area.trashMult}`);
      this.infoText.setText(parts.join('  ·  ')).setColor(COLORS.muted);
    } else {
      this.nameText.setIcon(ICON.lock).setColor(COLORS.muted).setText(area.name);
      this.infoText.setText(Areas.requirementText(area.id) ?? '').setColor('#ffb3b3');
    }
    this.onChange(area, unlocked);
  }

  /** Round button with a triangle pointing left (dir -1) or right (dir 1). */
  private makeArrow(x: number, dir: number): Phaser.GameObjects.Container {
    const scene = this.scene;
    const bg = scene.add.circle(0, 0, 40, COLORS.button).setStrokeStyle(5, COLORS.buttonShadow);
    const tri = scene.add.graphics();
    tri.fillStyle(0xffffff);
    tri.fillTriangle(dir * 16, 0, -dir * 10, -16, -dir * 10, 16);
    const arrow = scene.add.container(x, 0, [bg, tri]).setSize(90, 90);
    arrow.setInteractive({ useHandCursor: true });
    arrow.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => arrow.setScale(0.9));
    arrow.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => arrow.setScale(1));
    arrow.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      arrow.setScale(1);
      GameAudio.play(SFX.click);
      this.step(dir);
    });
    return arrow;
  }
}
