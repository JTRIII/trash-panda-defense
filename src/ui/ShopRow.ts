import Phaser from 'phaser';
import { Button } from './Button';
import { COLORS, makeText } from './theme';

export const SHOP_ROW_HEIGHT = 112;

/**
 * One line in a shop: [icon]  Title / subtitle  [button].
 * Used for upgrades, Repair, and the "double trash" ad offer.
 */
export class ShopRow extends Phaser.GameObjects.Container {
  private title: Phaser.GameObjects.Text;
  private subtitle: Phaser.GameObjects.Text;
  private iconImg: Phaser.GameObjects.Image;
  readonly button: Button;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    icon: string,
    onClick: () => void,
    opts: { width?: number; buttonColor?: number; buttonShadow?: number } = {},
  ) {
    super(scene, x, y);
    const w = opts.width ?? 660;
    const h = SHOP_ROW_HEIGHT - 12;
    const left = -w / 2;

    const bg = scene.add.graphics();
    bg.fillStyle(0x000000, 0.35);
    bg.fillRoundedRect(left, -h / 2, w, h, 20);

    // Fit the icon picture inside a 68px box, keeping its shape.
    this.iconImg = scene.add.image(left + 50, 0, icon);
    this.setIcon(icon);
    this.title = makeText(scene, left + 98, -18, '', 30).setOrigin(0, 0.5);
    this.subtitle = makeText(scene, left + 98, 22, '', 20, COLORS.muted).setOrigin(0, 0.5);
    this.button = new Button(scene, w / 2 - 105, -4, '', onClick, {
      width: 190,
      height: 74,
      fontSize: 30,
      color: opts.buttonColor,
      shadowColor: opts.buttonShadow,
    });

    this.add([bg, this.iconImg, this.title, this.subtitle, this.button]);
    scene.add.existing(this);
  }

  /** Change the row's picture (fitted inside a 68px box, keeping its shape). */
  setIcon(icon: string): this {
    this.iconImg.setTexture(icon);
    this.iconImg.setScale(68 / Math.max(this.iconImg.width, this.iconImg.height));
    return this;
  }

  /** Show or hide the row (hidden rows also stop taking taps). */
  setShown(shown: boolean): this {
    this.setVisible(shown);
    if (this.button.input) this.button.input.enabled = shown;
    return this;
  }

  /** Update everything shown on the row in one call. */
  set(title: string, subtitle: string, buttonLabel: string, enabled: boolean, buttonIcon: string | null = null): this {
    this.title.setText(title);
    this.subtitle.setText(subtitle);
    this.button.setLabel(buttonLabel, buttonIcon).setEnabled(enabled);
    return this;
  }
}
