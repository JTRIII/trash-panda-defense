import Phaser from 'phaser';
import { SFX } from '../assets/SynthSounds';
import { GameAudio } from '../services/AudioService';
import { IconText } from './IconText';
import { COLORS } from './theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  color?: number;
  shadowColor?: number;
  /** Optional icon texture key shown left of the text (see ICON in AssetLoader). */
  icon?: string;
}

/**
 * A big, chunky, thumb-friendly button.
 * It presses down when touched and fires `onClick` when the finger lifts
 * *on* the button (so you can slide off to cancel, like native buttons).
 */
export class Button extends Phaser.GameObjects.Container {
  private face: Phaser.GameObjects.Container;
  private label: IconText;
  private pressed = false;
  private enabled = true;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    onClick: () => void,
    opts: ButtonOptions = {},
  ) {
    super(scene, x, y);
    const w = opts.width ?? 400;
    const h = opts.height ?? 110;
    const color = opts.color ?? COLORS.button;
    const shadowColor = opts.shadowColor ?? COLORS.buttonShadow;
    const depthPx = Math.min(10, h * 0.1); // how far the button "sinks" when pressed
    const radius = Math.min(28, h * 0.3);

    // Dark slab underneath gives a 3D look.
    const shadow = scene.add.graphics();
    shadow.fillStyle(shadowColor);
    shadow.fillRoundedRect(-w / 2, -h / 2 + depthPx, w, h, radius);

    // The face (background + label) moves down when pressed.
    const bg = scene.add.graphics();
    bg.fillStyle(color);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    bg.fillStyle(0xffffff, 0.18);
    bg.fillRoundedRect(-w / 2 + 10, -h / 2 + 6, w - 20, h * 0.35, radius * 0.6);
    this.label = new IconText(scene, 0, 0, opts.icon ?? null, text, opts.fontSize ?? 46);
    this.face = scene.add.container(0, 0, [bg, this.label]);

    this.add([shadow, this.face]);
    this.setSize(w, h + depthPx);
    this.setInteractive({ useHandCursor: true });

    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (!this.enabled) return;
      this.pressed = true;
      this.face.y = depthPx * 0.7;
    });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      this.pressed = false;
      this.face.y = 0;
    });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      this.face.y = 0;
      if (!this.pressed || !this.enabled) return;
      this.pressed = false;
      GameAudio.play(SFX.click);
      onClick();
    });

    scene.add.existing(this);
  }

  /** Change the text, and optionally the icon (null = no icon). */
  setLabel(text: string, icon: string | null = null): this {
    this.label.setIcon(icon).setText(text);
    return this;
  }

  /** Disabled buttons are faded out and ignore taps. */
  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.setAlpha(enabled ? 1 : 0.45);
    if (!enabled) {
      this.pressed = false;
      this.face.y = 0;
    }
    return this;
  }
}
