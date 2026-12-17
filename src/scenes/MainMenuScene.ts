import Phaser from 'phaser';
import { ICON, RACCOON_TEX } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { SFX } from '../assets/SynthSounds';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { GameAudio } from '../services/AudioService';
import { Music } from '../services/MusicService';
import { SaveManager } from '../services/SaveManager';
import { Upgrades } from '../systems/Upgrades';
import { Dailies } from '../systems/Dailies';
import { Prestige } from '../systems/Prestige';
import { PERK_IDS } from '../config/balance';
import { AreaPicker } from '../ui/AreaPicker';
import { Button } from '../ui/Button';
import { MarshmallowBadge } from '../ui/MarshmallowBadge';
import { COLORS, drawBackground, makeText } from '../ui/theme';
import { IconText } from '../ui/IconText';
import { fadeIn, goToScene } from '../ui/transitions';

/** Title screen: pick an area, Play, Shop, Daily, House (prestige), Settings. */
export class MainMenuScene extends Phaser.Scene {
  private background: Phaser.GameObjects.Image | null = null;

  constructor() {
    super(SCENES.menu);
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    this.background = null;
    Music.play(MUSIC.menu);
    fadeIn(this);

    this.createTitle(cx);
    this.createCanAndThief(cx);

    // Buttons pop in one after another.
    const play = new Button(this, cx, 890, 'PLAY', () => goToScene(this, SCENES.game), { width: 440, height: 130, fontSize: 60 });
    const shop = new Button(this, cx, 1025, 'SHOP', () => goToScene(this, SCENES.shop), {
      width: 440,
      height: 100,
      fontSize: 46,
      color: COLORS.buttonSecondary,
      shadowColor: COLORS.buttonSecondaryShadow,
    });
    // Two smaller buttons side by side: daily rewards and Move House / perks.
    const small = { width: 300, height: 96, fontSize: 38, color: 0x7a5cc4, shadowColor: 0x4b3585 };
    const daily = new Button(this, cx - 160, 1150, 'DAILY', () => goToScene(this, SCENES.daily), { ...small, icon: ICON.gift });
    const house = new Button(this, cx + 160, 1150, 'HOUSE', () => goToScene(this, SCENES.house), { ...small, icon: ICON.house });
    // Red "something's waiting for you" dots.
    if (Dailies.hasSomethingToClaim()) this.addAlertDot(daily, 150, -40);
    const perkAffordable = PERK_IDS.some((id) => !Prestige.isPerkMaxed(id) && Prestige.caps() >= Prestige.perkCost(id));
    if (Prestige.canMove() || perkAffordable) this.addAlertDot(house, 150, -40);

    [play, shop, daily, house].forEach((b, i) => {
      b.setScale(0);
      this.tweens.add({ targets: b, scale: 1, delay: 350 + i * 120, duration: 350, ease: 'Back.easeOut' });
    });
    // Gentle "breathing" on PLAY so it invites a tap.
    this.tweens.add({ targets: play, scale: 1.04, delay: 900, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.createSettingsButton();
    new MarshmallowBadge(this, 24, 60, () => goToScene(this, SCENES.store, { returnTo: SCENES.menu }));

    // Area picker: the background follows the area you're looking at,
    // and PLAY only works for areas you've unlocked.
    new AreaPicker(this, cx, 750, (area, unlocked) => {
      this.background?.destroy();
      this.background = drawBackground(this, GAME_WIDTH, GAME_HEIGHT, area.id);
      play.setEnabled(unlocked);
    });

    // Wallets along the top, between the marshmallow badge and the gear.
    new IconText(this, 435, 45, ICON.trash, `${SaveManager.data.trash}`, 34, COLORS.trash);
    if (Prestige.caps() > 0 || Prestige.houseNumber() > 1) {
      new IconText(this, 435, 92, ICON.cap, `${Prestige.caps()}`, 30, '#ffd23f');
    }
  }

  /** Small pulsing red dot on a button's corner. */
  private addAlertDot(button: Button, dx: number, dy: number): void {
    const dot = this.add.circle(dx, dy, 15, 0xff3b3b).setStrokeStyle(4, 0xffffff);
    button.add(dot);
    this.tweens.add({ targets: dot, scale: 1.25, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Title drops in with a bounce, then wobbles slightly forever. */
  private createTitle(cx: number): void {
    const title = makeText(this, cx, 250, 'TRASH PANDA\nDEFENSE', 86, COLORS.trash, { lineSpacing: -10 });
    title.y = -150;
    this.tweens.add({ targets: title, y: 250, duration: 700, ease: 'Bounce.easeOut' });
    this.tweens.add({ targets: title, angle: { from: -2, to: 2 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /**
   * Little looping skit: a raccoon sneaks up to the can, rummages,
   * gets spooked, and runs off.
   */
  private createCanAndThief(cx: number): void {
    const canY = 560;
    const can = this.add.image(cx + 90, canY, Upgrades.canTier().texture).setScale(1.2);
    const raccoon = this.add.image(-120, canY, RACCOON_TEX.normal).setScale(1.6);

    const loop = () => {
      raccoon.setPosition(-120, canY).setFlipX(true).setAngle(0);
      this.tweens.chain({
        targets: raccoon,
        tweens: [
          // Sneak in.
          { x: cx - 70, duration: 1600, ease: 'Sine.easeInOut' },
          // Rummage: the raccoon wiggles and the can rattles.
          {
            angle: { from: -10, to: 10 },
            duration: 120,
            yoyo: true,
            repeat: 7,
            onStart: () => this.tweens.add({ targets: can, angle: { from: -4, to: 4 }, duration: 90, yoyo: true, repeat: 8 }),
          },
          // Spooked! Hop up and run back off-screen.
          {
            y: canY - 60,
            duration: 160,
            yoyo: true,
            ease: 'Quad.easeOut',
            onStart: () => raccoon.setFlipX(false),
          },
          { x: -150, duration: 700, ease: 'Quad.easeIn' },
        ],
        onComplete: () => this.time.delayedCall(900, loop),
      });
    };
    loop();
  }

  /** Round gear (settings) button in the top-right corner. */
  private createSettingsButton(): void {
    const bg = this.add.circle(0, 0, 40, 0x000000, 0.35);
    const icon = this.add.image(0, 0, ICON.gear).setDisplaySize(56, 56);
    const gear = this.add.container(GAME_WIDTH - 60, 60, [bg, icon]).setSize(84, 84);
    gear.setInteractive({ useHandCursor: true });
    gear.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      GameAudio.play(SFX.click);
      goToScene(this, SCENES.settings);
    });
    this.tweens.add({ targets: icon, angle: 360, duration: 6000, repeat: -1 });
  }
}
