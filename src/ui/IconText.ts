import Phaser from 'phaser';
import { COLORS, makeText } from './theme';

export type IconTextAlign = 'left' | 'center' | 'right';

/**
 * A picture followed by text, e.g. [can icon] 125.
 *
 * Phaser text can't contain images, so this lines an Image and a Text up side
 * by side and keeps them together when the text changes. The icon is sized to
 * match the font. `align` says which point x/y refers to: the left edge, the
 * middle, or the right edge of the whole thing.
 */
export class IconText extends Phaser.GameObjects.Container {
  private icon: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;
  private readonly fontSize: number;
  private readonly align: IconTextAlign;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    iconKey: string | null,
    text: string,
    fontSize = 40,
    color: string = COLORS.text,
    align: IconTextAlign = 'center',
  ) {
    super(scene, x, y);
    this.fontSize = fontSize;
    this.align = align;
    this.icon = scene.add.image(0, 0, iconKey ?? '__MISSING').setOrigin(0, 0.5);
    this.label = makeText(scene, 0, 0, text, fontSize, color).setOrigin(0, 0.5);
    this.add([this.icon, this.label]);
    this.setIcon(iconKey);
    scene.add.existing(this);
  }

  /** The text currently shown. */
  get text(): string {
    return this.label.text;
  }

  setText(text: string): this {
    this.label.setText(text);
    this.layout();
    return this;
  }

  /** Change the picture, or pass null for text only. */
  setIcon(iconKey: string | null): this {
    if (iconKey) {
      this.icon.setTexture(iconKey).setVisible(true);
      // Make the icon a bit taller than the letters, keeping its shape.
      const h = this.fontSize * 1.3;
      this.icon.setDisplaySize((this.icon.width / this.icon.height) * h, h);
    } else {
      this.icon.setVisible(false);
    }
    this.layout();
    return this;
  }

  setColor(color: string): this {
    this.label.setColor(color);
    return this;
  }

  /** Total width of icon + gap + text. */
  get contentWidth(): number {
    return (this.icon.visible ? this.icon.displayWidth + this.gap : 0) + this.label.width;
  }

  private get gap(): number {
    return this.label.text ? this.fontSize * 0.2 : 0;
  }

  private layout(): void {
    const total = this.contentWidth;
    let left = 0;
    if (this.align === 'center') left = -total / 2;
    if (this.align === 'right') left = -total;
    this.icon.x = left;
    this.label.x = this.icon.visible ? left + this.icon.displayWidth + this.gap : left;
  }
}
