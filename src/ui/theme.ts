import Phaser from 'phaser';
import type { AreaId } from '../config/balance';
import { Areas } from '../systems/Areas';
import { paintArea } from './AreaBackgrounds';

/** Shared look & feel: fonts, colours, draw order. */

export const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';

export const COLORS = {
  text: '#ffffff',
  trash: '#ffd23f',
  danger: '#ff5a5a',
  muted: '#c9d6c3',
  button: 0xf4a623,
  buttonShadow: 0xa86400,
  buttonSecondary: 0x4f8fd6,
  buttonSecondaryShadow: 0x2a5c94,
  buttonDanger: 0xd94848,
  buttonDangerShadow: 0x8f2a2a,
  buttonGood: 0x3fae5a,
  buttonGoodShadow: 0x23733a,
  buttonOff: 0x6b6b6b,
  buttonOffShadow: 0x3d3d3d,
} as const;

/**
 * Draw order ("depth"): higher numbers are drawn on top.
 * Raccoons and the can use their y position as depth (between 0 and ~1300)
 * so things lower on screen overlap things above them.
 */
export const DEPTH = {
  background: -100,
  flying: 5000,
  effects: 6000,
  hud: 7000,
  overlay: 8000,
} as const;

/**
 * Creates centred, outlined text that stays crisp on high-DPI phones.
 * All game text goes through here so the style is consistent.
 */
export function makeText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 40,
  color: string = COLORS.text,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      stroke: '#1a1a1a',
      strokeThickness: Math.max(4, Math.round(size * 0.14)),
      align: 'center',
      resolution: 2,
      ...extra,
    })
    .setOrigin(0.5);
}

/**
 * The ground behind every screen. Defaults to the area picked on the main menu,
 * so menus match where you're about to play. (Painters are in AreaBackgrounds.ts.)
 */
export function drawBackground(scene: Phaser.Scene, width: number, height: number, area?: AreaId): Phaser.GameObjects.Image {
  return paintArea(scene, area ?? Areas.current().id, width, height, DEPTH.background);
}
