import Phaser from 'phaser';
import type { AreaId } from '../config/balance';

/**
 * One painter per area. Each draws the whole 720x1280 ground into a Graphics
 * object. Everything is plain shapes (no image files), and the random bits use
 * a fixed seed so an area looks the same every time you visit it.
 *
 * Keep the middle fairly plain: raccoons walk over all of this.
 * The can sits at y ≈ 1060, on the "ground strip" that starts at 76% height.
 */
type Painter = (g: Phaser.GameObjects.Graphics, w: number, h: number, rnd: Phaser.Math.RandomDataGenerator) => void;

/** Where the bottom strip (sidewalk, curb, campsite) begins. */
const STRIP = 0.76;

const PAINTERS: Record<AreaId, Painter> = {
  backyard(g, w, h, rnd) {
    g.fillStyle(0x3e6b37);
    g.fillRect(0, 0, w, h);
    // Grass tufts.
    g.fillStyle(0x35602f);
    for (let i = 0; i < 70; i++) {
      g.fillEllipse(rnd.between(0, w), rnd.between(0, h * 0.75), rnd.between(18, 40), rnd.between(6, 12));
    }
    // A few little flowers.
    for (let i = 0; i < 14; i++) {
      const x = rnd.between(20, w - 20);
      const y = rnd.between(140, h * 0.72);
      g.fillStyle(rnd.pick([0xfff3a0, 0xffb3c7, 0xffffff]));
      g.fillCircle(x, y, 4);
    }
    // Sidewalk slab at the bottom where the can lives.
    const top = h * STRIP;
    g.fillStyle(0x8b8f8a);
    g.fillRect(0, top, w, h - top);
    g.fillStyle(0x777b76);
    g.fillRect(0, top, w, 10);
    g.lineStyle(3, 0x777b76);
    for (let x = 0; x <= w; x += 180) g.lineBetween(x, top, x, h);
  },

  parkingLot(g, w, h, rnd) {
    // Asphalt with speckles.
    g.fillStyle(0x4b4f56);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle(rnd.pick([0x565a62, 0x41454b]));
      g.fillCircle(rnd.between(0, w), rnd.between(0, h), rnd.between(1, 3));
    }
    // Two rows of painted parking spaces.
    g.lineStyle(6, 0xe9e9e2, 0.8);
    for (const rowY of [150, 560]) {
      for (let x = 30; x <= w; x += 130) g.lineBetween(x, rowY, x, rowY + 200);
      g.lineBetween(0, rowY + 200, w, rowY + 200);
    }
    // Oil stains.
    g.fillStyle(0x2f3237, 0.7);
    for (let i = 0; i < 6; i++) {
      g.fillEllipse(rnd.between(60, w - 60), rnd.between(180, 880), rnd.between(40, 80), rnd.between(20, 34));
    }
    // A crack or two.
    g.lineStyle(3, 0x35383d);
    for (let i = 0; i < 3; i++) {
      let x = rnd.between(80, w - 80);
      let y = rnd.between(420, 880);
      for (let s = 0; s < 5; s++) {
        const nx = x + rnd.between(-30, 30);
        const ny = y + rnd.between(12, 26);
        g.lineBetween(x, y, nx, ny);
        x = nx;
        y = ny;
      }
    }
    // Curb (yellow-painted edge) and a concrete strip for the can.
    const top = h * STRIP;
    g.fillStyle(0x9a9c98);
    g.fillRect(0, top, w, h - top);
    g.fillStyle(0xf2c230);
    g.fillRect(0, top - 4, w, 18);
    g.fillStyle(0x1f2124, 0.35);
    for (let x = 0; x < w; x += 60) g.fillRect(x, top - 4, 30, 18);
    // Storm drain.
    g.fillStyle(0x2a2c30);
    g.fillRoundedRect(w - 170, top + 40, 110, 50, 6);
    g.lineStyle(4, 0x55585d);
    for (let x = w - 158; x < w - 60; x += 18) g.lineBetween(x, top + 46, x, top + 84);
  },

  campground(g, w, h, rnd) {
    // Dusky forest floor.
    g.fillStyle(0x2f4a2a);
    g.fillRect(0, 0, w, h);
    g.fillStyle(0x283f24);
    for (let i = 0; i < 60; i++) {
      g.fillEllipse(rnd.between(0, w), rnd.between(0, h * 0.75), rnd.between(20, 46), rnd.between(8, 14));
    }
    // Fallen pine needles / leaves.
    for (let i = 0; i < 40; i++) {
      g.fillStyle(rnd.pick([0x8a5a2b, 0xa8733a, 0x6b4a26]));
      g.fillEllipse(rnd.between(0, w), rnd.between(120, h * 0.74), 10, 5);
    }
    // Rocks.
    for (let i = 0; i < 7; i++) {
      const x = rnd.between(40, w - 40);
      const y = rnd.between(200, 900);
      g.fillStyle(0x7a7f86);
      g.fillEllipse(x, y, rnd.between(34, 56), rnd.between(22, 32));
      g.fillStyle(0x9aa0a8);
      g.fillEllipse(x - 6, y - 5, 16, 8);
    }
    // Row of pine trees along the top edge (mostly under the HUD).
    for (let x = -30; x < w + 60; x += 80) {
      const th = rnd.between(170, 230);
      const tx = x + rnd.between(-10, 10);
      g.fillStyle(0x5a3b22);
      g.fillRect(tx - 7, th - 40, 14, 40);
      g.fillStyle(rnd.pick([0x1d3b23, 0x224428, 0x183320]));
      for (let tier = 0; tier < 3; tier++) {
        const ty = th - 40 - tier * 45;
        g.fillTriangle(tx - 56 + tier * 12, ty, tx + 56 - tier * 12, ty, tx, ty - 75);
      }
    }
    // Dirt campsite at the bottom, with a log and a fire ring.
    const top = h * STRIP;
    g.fillStyle(0x7d5c3c);
    g.fillRect(0, top, w, h - top);
    g.fillStyle(0x6a4d32);
    g.fillRect(0, top, w, 10);
    for (let i = 0; i < 30; i++) {
      g.fillStyle(0x8f6c49);
      g.fillCircle(rnd.between(0, w), rnd.between(top + 20, h), rnd.between(2, 5));
    }
    // Log bench (left).
    g.fillStyle(0x6b4423);
    g.fillRoundedRect(40, top + 150, 170, 44, 20);
    g.fillStyle(0xc89a62);
    g.fillEllipse(205, top + 172, 22, 40);
    // Fire ring (right).
    const fx = w - 120;
    const fy = top + 180;
    g.fillStyle(0x3a2a1c);
    g.fillEllipse(fx, fy, 120, 50);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      g.fillStyle(0x8a8f96);
      g.fillEllipse(fx + Math.cos(a) * 62, fy + Math.sin(a) * 27, 26, 18);
    }
    g.fillStyle(0xff8c2b);
    g.fillTriangle(fx - 26, fy + 4, fx + 26, fy + 4, fx, fy - 50);
    g.fillStyle(0xffd23f);
    g.fillTriangle(fx - 13, fy + 4, fx + 13, fy + 4, fx, fy - 26);
  },
};

/**
 * Draws an area's ground and returns it as a plain Image.
 *
 * Why not just keep the Graphics? Phaser re-draws every shape in a Graphics
 * object on EVERY frame. The parking lot alone is ~300 shapes (each circle is
 * cut into many triangles), which made phones lag. So we paint the shapes once,
 * "bake" them into a texture, and show that texture as one cheap image.
 * The texture is cached, so each area is only ever painted once per session.
 */
export function paintArea(scene: Phaser.Scene, area: AreaId, width: number, height: number, depth: number): Phaser.GameObjects.Image {
  const key = `area_bg_${area}_${width}x${height}`;
  if (!scene.textures.exists(key)) {
    // make.graphics(..., false) builds it without adding it to the scene.
    const g = scene.make.graphics({}, false);
    PAINTERS[area](g, width, height, new Phaser.Math.RandomDataGenerator([area]));
    g.generateTexture(key, width, height);
    g.destroy();
  }
  return scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(depth);
}
