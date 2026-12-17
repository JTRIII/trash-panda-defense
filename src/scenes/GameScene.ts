import Phaser from 'phaser';
import { ICON, RACCOON_TEX } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { SFX } from '../assets/SynthSounds';
import { BALANCE, RACCOON_TYPES, type AreaDef, type RaccoonKind } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { RACCOON_EVENTS, type HitResult, type Raccoon } from '../entities/Raccoon';
import { TrashCan } from '../entities/TrashCan';
import { GameAudio } from '../services/AudioService';
import { Music } from '../services/MusicService';
import { SaveManager } from '../services/SaveManager';
import { EffectsSystem } from '../systems/EffectsSystem';
import { InputSystem } from '../systems/InputSystem';
import { SpawnSystem } from '../systems/SpawnSystem';
import { Areas } from '../systems/Areas';
import { Dailies, type QuestEvent } from '../systems/Dailies';
import { Prestige } from '../systems/Prestige';
import { Marshmallows } from '../systems/Marshmallows';
import { DefenseSystem } from '../systems/DefenseSystem';
import { Economy } from '../systems/Economy';
import { Upgrades } from '../systems/Upgrades';
import { WaveManager, type WaveInfo } from '../systems/WaveManager';
import { COLORS, DEPTH, drawBackground, makeText } from '../ui/theme';
import { IconText } from '../ui/IconText';
import { fadeIn } from '../ui/transitions';
import type { GameOverData } from './GameOverScene';
import type { WaveShopData } from './WaveShopScene';

/**
 * Which part of the wave cycle we're in:
 *
 *   banner ──▶ fighting ──(all spawned & all bonked)──▶ cleared ──(WaveShop overlay)──▶ banner (next wave) …
 *                 ▲  │
 *                 │  └──(can destroyed)──▶ over ──(GameOver overlay)
 *                 └────────────(revive)───────────────┘
 */
type Phase = 'banner' | 'fighting' | 'cleared' | 'over';

/**
 * The actual game. This scene mostly *wires systems together*:
 * waves, spawning, input, effects and scoring each live in their own class.
 */
export class GameScene extends Phaser.Scene {
  // NOTE: Phaser re-uses the same scene object when you press Retry, so all
  // per-run state is (re)initialised in `create()`, not in field initialisers.
  //
  // A few fields are public because the overlay scenes (WaveShop, GameOver)
  // work with the live run: healing the can, adding trash, reviving.
  can!: TrashCan;
  economy!: Economy;
  /** Repairs bought this run (each one costs more). */
  repairsBought = 0;

  private raccoons: Raccoon[] = [];
  /** Where this run takes place (picked on the main menu). */
  private area!: AreaDef;
  private waves!: WaveManager;
  private spawner!: SpawnSystem;
  private effects!: EffectsSystem;
  private inputSystem!: InputSystem;
  private defenses!: DefenseSystem;

  private phase: Phase = 'banner';
  private bonks = 0;
  /** Revive can only be used once per run. */
  private revived = false;
  /** "New trash bag" revives bought with marshmallows this run (each costs more). */
  private bagRevivesUsed = 0;
  private canDownText: Phaser.GameObjects.Text | null = null;
  /** Remaining hit-stop freeze in ms (see BALANCE.effects.hitStopMs). */
  private hitStopMs = 0;
  /** When the last hit-stop happened (scene time), for the cooldown. */
  private lastHitStopAt = -Infinity;
  /** HUD numbers changed; redraw them once at the end of the frame (not once per bonk). */
  private hudDirty = false;
  private lowHpWarning!: Phaser.GameObjects.Rectangle;
  private lowHpActive = false;
  /** The can got hit during this wave (for the "without a scratch" quest). */
  private canHitThisWave = false;
  private pauseButton!: Phaser.GameObjects.Container;

  private trashText!: IconText;
  private bonksText!: IconText;
  private waveText!: Phaser.GameObjects.Text;
  private leftText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.game);
  }

  create(): void {
    this.raccoons = [];
    this.bonks = 0;
    this.repairsBought = 0;
    this.revived = false;
    this.bagRevivesUsed = 0;
    this.canDownText = null;
    this.phase = 'banner';
    this.hitStopMs = 0;
    this.lastHitStopAt = -Infinity;
    this.hudDirty = false;
    this.lowHpActive = false;
    this.canHitThisWave = false;

    this.area = Areas.current();
    drawBackground(this, GAME_WIDTH, GAME_HEIGHT, this.area.id);
    Music.play(MUSIC.game);
    fadeIn(this);

    this.can = new TrashCan(this, GAME_WIDTH / 2, 1060, Upgrades.maxHp(), Upgrades.canTier().texture);
    this.can.on('damaged', (amount: number) => this.onCanDamaged(amount));
    this.can.on('destroyed', () => this.onCanDestroyed());

    this.economy = new Economy(() => Upgrades.trashMultiplier() * this.area.trashMult);
    this.waves = new WaveManager(this.area);
    this.effects = new EffectsSystem(this);
    this.spawner = new SpawnSystem(this, this.can);
    this.inputSystem = new InputSystem(
      this,
      () => this.raccoons,
      () => Upgrades.bonkRadius(),
      {
        onHit: (r, result) => this.onRaccoonHit(r, result, true),
        onMiss: (x, y) => this.effects.tapRing(x, y, Upgrades.bonkRadius() + 20),
      },
    );
    this.defenses = new DefenseSystem({
      scene: this,
      can: this.can,
      effects: this.effects,
      raccoons: () => this.raccoons,
      hitRaccoon: (r) => this.onRaccoonHit(r, r.hit('defense'), false),
      scareRaccoon: (r) => {
        if (!r.isAlive) return;
        // Bosses don't scare that easily: it only counts as one hit.
        if (r.def.boss) {
          this.onRaccoonHit(r, r.hit('defense'), false);
          return;
        }
        r.blastAway();
        this.onRaccoonHit(r, 'knocked', false);
      },
    });

    this.syncUpgrades();
    this.createHud();
    this.createLowHpWarning();
    this.beginNextWave();
  }

  // -------------------------------------------------------------------------
  // Called by overlay scenes
  // -------------------------------------------------------------------------

  /** Apply upgrade and defense levels to the live run (after buying something mid-run). */
  syncUpgrades(): void {
    this.can.setLook(Upgrades.canTier().texture);
    this.can.setMaxHp(Upgrades.maxHp());
    this.can.damageMultiplier = Upgrades.damageMultiplier();
    this.defenses.sync();
  }

  /** The between-wave shop closed: start the next wave. */
  continueAfterShop(): void {
    this.syncUpgrades();
    this.updateHud();
    this.beginNextWave();
  }

  /**
   * Stand the can back up and clear the raccoons around it.
   * 'ad'  = rewarded-ad revive (once per run, half HP).
   * 'bag' = "new trash bag" bought with marshmallows (any number of times, full HP).
   */
  revive(kind: 'ad' | 'bag'): void {
    const fraction = kind === 'ad' ? BALANCE.ads.reviveHpFraction : BALANCE.marshmallows.reviveHpFraction;
    if (kind === 'ad') this.revived = true;
    else this.bagRevivesUsed += 1;
    this.canDownText?.destroy();
    this.canDownText = null;
    this.can.revive(this.can.maxHp * fraction);
    for (const r of this.raccoons) r.blastAway();
    this.effects.shake(250, 0.012);
    this.effects.floatText(this.can.x, this.can.y - 150, kind === 'bag' ? 'NEW BAG!' : 'REVIVED!', '#7dff7a', 56);
    this.inputSystem.enabled = true;
    this.pauseButton.setVisible(true);
    this.phase = 'fighting';
    Music.play(MUSIC.game);
  }

  /** Quit from the pause menu: keep the trash, record the run, back to the menu. */
  quitRun(): void {
    this.economy.bank();
    Areas.recordWave(this.area.id, this.waves.wave);
    SaveManager.update((d) => {
      d.bestBonks = Math.max(d.bestBonks, this.bonks);
      d.gamesPlayed += 1;
    });
    this.scene.start(SCENES.menu);
  }

  private openPause(): void {
    if (this.phase === 'over') return;
    this.scene.launch(SCENES.pause);
    this.scene.pause();
  }

  /** Phaser calls this every frame. `delta` = ms since the last frame. */
  update(_time: number, delta: number): void {
    // Clamp so a lag spike (or switching tabs) can't teleport raccoons into the can.
    const dt = Math.min(delta, 50);

    // Hit-stop: freeze the action for a few ms after a big bonk (tweens/effects keep playing).
    if (this.hitStopMs > 0) {
      this.hitStopMs -= delta;
      return;
    }

    this.updateLowHpWarning();

    if (this.phase === 'fighting') {
      for (const kind of this.waves.update(dt, this.aliveCount())) this.spawnFromWave(kind);
    }

    if (this.phase !== 'over') this.defenses.tick(dt);

    for (const r of this.raccoons) {
      // After game over, only the ones already flying keep moving.
      if (this.phase === 'over' && r.isAlive) continue;
      r.tick(dt);
    }

    // Clean up raccoons that have flown off-screen.
    if (this.raccoons.some((r) => r.isGone)) {
      this.raccoons = this.raccoons.filter((r) => {
        if (r.isGone) r.destroy();
        return !r.isGone;
      });
    }

    if (this.phase === 'fighting' && this.waves.doneSpawning && this.aliveCount() === 0) {
      this.onWaveCleared();
    }

    this.updateLeftCounter();
    this.flushHud();
  }

  // -------------------------------------------------------------------------
  // Wave flow
  // -------------------------------------------------------------------------

  private beginNextWave(): void {
    const info = this.waves.startNextWave();
    this.defenses.onWaveStart();
    this.phase = 'banner';
    this.economy.startWave();
    this.canHitThisWave = false;
    this.waveText.setText(`WAVE ${info.wave}`);
    this.showWaveBanner(info);
    GameAudio.play(SFX.waveStart);

    this.time.delayedCall(BALANCE.waves.bannerMs, () => {
      if (this.phase === 'banner') this.phase = 'fighting';
    });
  }

  private onWaveCleared(): void {
    this.phase = 'cleared';
    GameAudio.play(SFX.waveClear);

    // Clear bonus: helps pay for the upgrades you'll need for the next waves.
    const w = this.waves.wave;
    const bonus = Math.round(
      (BALANCE.waves.clearBonusBase + BALANCE.waves.clearBonusPerWave * w) * this.area.trashMult * Prestige.trashMultiplier(),
    );
    this.economy.add(bonus);
    this.effects.floatText(GAME_WIDTH / 2, 520, `WAVE CLEAR +${bonus}`, COLORS.trash, 48);
    this.updateHud();
    this.quest({ type: 'trash', amount: bonus });
    this.quest({ type: 'waveCleared', area: this.area.id, wave: w, noDamage: !this.canHitThisWave });
    Prestige.recordWave(this.area.id, w);
    this.economy.bank(); // also saves quest progress

    // Short pause so the last raccoon can finish flying away, then open the shop
    // on top of this (paused) scene.
    this.time.delayedCall(BALANCE.waves.shopDelayMs, () => {
      if (this.phase !== 'cleared') return;
      const data: WaveShopData = { wave: this.waves.wave };
      this.scene.launch(SCENES.waveShop, data);
      this.scene.pause();
    });
  }

  /** Big "WAVE 3" title, plus an intro card for any raccoon type that's new this wave. */
  private showWaveBanner(info: WaveInfo): void {
    const cx = GAME_WIDTH / 2;
    const parts: Phaser.GameObjects.GameObject[] = [makeText(this, cx, 440, `WAVE ${info.wave}`, 110)];

    if (info.wave === 1) {
      parts.push(makeText(this, cx, 540, this.area.name, 50, '#ffe14d'));
      parts.push(makeText(this, cx, 610, 'Tap the raccoons!', 44));
    }
    if (info.boss) {
      parts.push(makeText(this, cx, 540, 'BOSS WAVE!', 64, COLORS.danger));
    }

    // Intro card for each new type: picture, then name, then hint, stacked.
    info.newKinds.forEach((kind, i) => {
      const def = RACCOON_TYPES[kind];
      const y = 600 + i * 230;
      const pic = this.add.image(cx, y, RACCOON_TEX[kind]).setScale(Math.min(def.scale, 1.2)).setAlpha(Math.max(def.alpha, 0.5));
      if (def.tint !== undefined) pic.setTint(def.tint);
      const name = makeText(this, cx, y + 85, `NEW: ${def.name}!`, 40, '#ffe14d');
      const hint = makeText(this, cx, y + 135, def.hint, 30);
      parts.push(pic, name, hint);
    });

    // New-type intros get a bit longer on screen so you can read them.
    const hold = BALANCE.waves.bannerMs + (info.newKinds.length > 0 ? 700 : 0);
    this.popInThenOut(parts, hold);
  }

  /** Shared animation for banners: pop in, wait, float up and fade, then destroy. */
  private popInThenOut(objects: Phaser.GameObjects.GameObject[], totalMs: number): void {
    for (const obj of objects) {
      const o = obj as Phaser.GameObjects.Image; // anything with x/y/scale/alpha/depth
      o.setDepth(DEPTH.overlay);
      const targetScale = o.scaleX;
      o.setScale(targetScale * 0.3);
      this.tweens.chain({
        targets: o,
        tweens: [
          { scale: targetScale, duration: 280, ease: 'Back.easeOut' },
          { alpha: 0, y: o.y - 40, delay: Math.max(0, totalMs - 580), duration: 300 },
        ],
        onComplete: () => o.destroy(),
      });
    }
  }

  // -------------------------------------------------------------------------
  // Raccoons
  // -------------------------------------------------------------------------

  /** Spawn the next raccoon the wave asked for. */
  private spawnFromWave(kind: RaccoonKind): void {
    const info = this.waves.info;
    const r = this.spawner.spawn(kind, {
      speedMult: info?.speedMult,
      hp: kind === 'boss' ? info?.bossHp : undefined,
    });
    this.addRaccoon(r);
    if (r.def.boss) {
      GameAudio.play(SFX.roar);
      this.effects.shake(500, 0.01);
      this.effects.word(GAME_WIDTH / 2, 300, 'BOSS INCOMING!', COLORS.danger);
    }
  }

  /** Start tracking a raccoon and listen for its special moves. */
  private addRaccoon(r: Raccoon): void {
    this.raccoons.push(r);
    if (r.def.steals) {
      r.on(RACCOON_EVENTS.steal, () => this.onSteal(r));
      r.on(RACCOON_EVENTS.escaped, () => this.onThiefEscaped(r));
    }
    if (r.def.blink) {
      r.on(RACCOON_EVENTS.blink, (fromX: number, fromY: number) => {
        GameAudio.play(SFX.poof);
        this.effects.smoke(fromX, fromY);
        this.effects.smoke(r.x, r.y);
      });
    }
  }

  /** A Bandit reached the can: it grabs some trash and runs. */
  private onSteal(r: Raccoon): void {
    const steals = r.def.steals!;
    const taken = this.economy.steal(steals.base + steals.perWave * this.waves.wave);
    r.startFleeing(taken);
    GameAudio.play(SFX.steal);
    this.effects.floatText(this.can.x, this.can.y - 120, taken > 0 ? `-${taken} STOLEN!` : 'Nothing to steal!', COLORS.danger, 36);
    this.updateHud();
  }

  private onThiefEscaped(r: Raccoon): void {
    if (r.carrying <= 0 || this.phase === 'over') return;
    const x = Phaser.Math.Clamp(r.x, 140, GAME_WIDTH - 140);
    const y = Phaser.Math.Clamp(r.y, 180, GAME_HEIGHT - 200);
    this.effects.floatText(x, y, 'Got away!', COLORS.danger, 34);
  }

  /** A Mama got knocked off: her babies tumble out in all directions. */
  private spawnBabies(mama: Raccoon): void {
    const spawn = mama.def.spawnsOnKnock!;
    const x = Phaser.Math.Clamp(mama.x, 60, GAME_WIDTH - 60);
    const y = Phaser.Math.Clamp(mama.y, 160, 900);
    for (let i = 0; i < spawn.count; i++) {
      const baby = this.spawner.spawnAt(spawn.kind, x, y, { speedMult: this.waves.info?.speedMult });
      const angle = (Math.PI * 2 * i) / spawn.count + Phaser.Math.FloatBetween(-0.4, 0.4);
      baby.shove(Math.cos(angle), Math.sin(angle), 110);
      this.addRaccoon(baby);
    }
  }

  private aliveCount(): number {
    let n = 0;
    for (const r of this.raccoons) if (r.isAlive) n++;
    return n;
  }

  // -------------------------------------------------------------------------
  // Events
  // -------------------------------------------------------------------------

  /**
   * A raccoon got hit, by a tap (`byPlayer`) or by a defense.
   * Defenses earn trash too, but with lighter effects so the screen isn't
   * shaking all the time.
   */
  private onRaccoonHit(r: Raccoon, result: HitResult, byPlayer: boolean): void {
    if (result === 'blocked') {
      // Hard Hat: the pebble/zap bounced off the helmet.
      GameAudio.play(SFX.tink);
      this.effects.word(r.x, r.y - 70, 'TINK!', '#d6e2f0');
      return;
    }
    if (result === 'hurt') {
      GameAudio.play(SFX.thud);
      if (byPlayer) this.effects.thud(r.x, r.y);
      else this.effects.pop(r.x, r.y);
      return;
    }
    if (result !== 'knocked') return;

    GameAudio.play(SFX.bonk);
    const reward = this.economy.earn(r.def.trash);
    this.bonks += 1;
    if (byPlayer || r.def.boss) {
      this.effects.bonk(r.x, r.y);
      this.tryHitStop(r.def.boss ? 3 : 1);
    } else {
      this.effects.pop(r.x, r.y);
    }
    this.effects.floatText(r.x, r.y - 30, `+${reward}`, COLORS.trash, 40, true);
    this.quest({ type: 'bonk', kind: r.def.kind });
    this.quest({ type: 'trash', amount: reward });
    if (r.def.boss) this.quest({ type: 'boss' });

    // Caught a Bandit before it got away: you get your trash back.
    if (r.carrying > 0) {
      this.quest({ type: 'catchBandit' });
      this.economy.recover(r.carrying);
      this.effects.floatText(r.x, r.y - 90, `+${r.carrying} back!`, '#7dff7a', 34);
      r.carrying = 0;
    }
    if (r.def.spawnsOnKnock) this.spawnBabies(r);
    if (r.def.boss) {
      this.effects.shake(400, 0.015);
      this.effects.word(r.x, r.y - 140, 'BOSS DOWN!', '#7dff7a');
    }
    this.updateHud();
  }

  /** Report something to the daily quests, and cheer if one got finished. */
  private quest(e: QuestEvent): void {
    for (const title of Dailies.track(e)) {
      GameAudio.play(SFX.buy);
      this.effects.floatText(GAME_WIDTH / 2, 250, `QUEST DONE!\n${title}`, '#7dff7a', 42);
    }
  }

  private onCanDamaged(amount: number): void {
    this.canHitThisWave = true;
    GameAudio.play(SFX.chomp);
    // Locking Lid makes damage fractional, so show one decimal when needed (e.g. "-4.7").
    const shown = Math.round(amount * 10) / 10;
    this.effects.floatText(this.can.x + Phaser.Math.Between(-40, 40), this.can.y - 90, `-${shown}`, COLORS.danger, 32, true);
    this.effects.shake(BALANCE.effects.canHitShakeMs, BALANCE.effects.canHitShakeIntensity);
  }

  private onCanDestroyed(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.inputSystem.enabled = false;
    this.pauseButton.setVisible(false);
    Music.stop();

    GameAudio.play(SFX.gameOver);
    this.effects.shake(BALANCE.effects.gameOverShakeMs, BALANCE.effects.gameOverShakeIntensity);
    for (const r of this.raccoons) if (r.isAlive) r.celebrate();

    this.canDownText = makeText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 100, 'CAN DOWN!', 90, COLORS.danger)
      .setDepth(DEPTH.overlay)
      .setScale(0.2);
    this.tweens.add({ targets: this.canDownText, scale: 1, duration: 400, ease: 'Back.easeOut' });

    this.time.delayedCall(BALANCE.gameOverDelayMs, () => this.showGameOver());
  }

  /**
   * Save results and show the Game Over screen *on top of* this paused scene,
   * so a revive can pick the run back up where it left off.
   * (gamesPlayed is counted by GameOverScene when you actually leave the run.)
   */
  private showGameOver(): void {
    this.canDownText?.setVisible(false); // would show through the overlay
    this.economy.bank();
    const wave = this.waves.wave;
    const previousBest = Areas.best(this.area.id);
    const unlocked = Areas.recordWave(this.area.id, wave);
    SaveManager.update((d) => {
      d.bestBonks = Math.max(d.bestBonks, this.bonks);
    });

    const data: GameOverData = {
      wave,
      bonks: this.bonks,
      trashEarned: this.economy.runTrash,
      totalTrash: SaveManager.data.trash,
      areaName: this.area.name,
      bestWave: Areas.best(this.area.id),
      isNewBest: wave > previousBest,
      unlockedAreas: unlocked,
      canRevive: !this.revived,
      bagReviveCost: Marshmallows.reviveCost(this.bagRevivesUsed),
    };
    this.scene.launch(SCENES.gameOver, data);
    this.scene.pause();
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------

  private createHud(): void {
    const bar = this.add.graphics().setDepth(DEPTH.hud);
    bar.fillStyle(0x000000, 0.35);
    bar.fillRect(0, 0, GAME_WIDTH, 110);

    this.trashText = new IconText(this, 30, 58, ICON.trash, '', 44, COLORS.trash, 'left').setDepth(DEPTH.hud);
    this.bonksText = new IconText(this, GAME_WIDTH - 30, 58, ICON.raccoon, '', 44, COLORS.text, 'right').setDepth(DEPTH.hud);
    this.waveText = makeText(this, GAME_WIDTH / 2, 42, '', 38).setDepth(DEPTH.hud);
    this.leftText = makeText(this, GAME_WIDTH / 2, 84, '', 22, COLORS.muted).setDepth(DEPTH.hud);
    this.updateHud();

    // Pause button, just under the HUD bar on the right. (InputSystem ignores
    // taps that land on buttons, so this never bonks a raccoon behind it.)
    const bg = this.add.circle(0, 0, 34, 0x000000, 0.4);
    const icon = this.add.image(0, 0, ICON.pause).setDisplaySize(40, 40);
    this.pauseButton = this.add.container(GAME_WIDTH - 50, 160, [bg, icon]).setDepth(DEPTH.hud).setSize(76, 76);
    this.pauseButton.setInteractive({ useHandCursor: true });
    this.pauseButton.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      GameAudio.play(SFX.click);
      this.openPause();
    });
  }

  /** Red pulsing screen edge, shown while the can is low on health. */
  private createLowHpWarning(): void {
    this.lowHpWarning = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT)
      .setStrokeStyle(36, 0xff2020, 0.55)
      .setDepth(DEPTH.hud - 1)
      .setAlpha(0);
  }

  private updateLowHpWarning(): void {
    const low = this.phase !== 'over' && this.can.hp < this.can.maxHp * BALANCE.effects.lowHpWarningFraction;
    if (low === this.lowHpActive) return;
    this.lowHpActive = low;
    this.tweens.killTweensOf(this.lowHpWarning);
    if (low) {
      this.lowHpWarning.setAlpha(0.3);
      this.tweens.add({ targets: this.lowHpWarning, alpha: 1, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      this.tweens.add({ targets: this.lowHpWarning, alpha: 0, duration: 300 });
    }
  }

  /**
   * Freeze the action for a split second after a big bonk, but only when the
   * screen is calm. (Back-to-back freezes during a crowd feel like lag.)
   */
  private tryHitStop(strength: number): void {
    const fx = BALANCE.effects;
    const now = this.time.now;
    if (now - this.lastHitStopAt < fx.hitStopCooldownMs) return;
    if (strength <= 1 && this.aliveCount() > fx.hitStopMaxRaccoons) return;
    this.lastHitStopAt = now;
    this.hitStopMs = fx.hitStopMs * strength;
  }

  /**
   * Mark the HUD numbers as changed. Redrawing text is slow on phones, so
   * many bonks in one frame only cause one redraw (in flushHud, from update()).
   */
  private updateHud(): void {
    this.hudDirty = true;
  }

  private flushHud(): void {
    if (!this.hudDirty) return;
    this.hudDirty = false;
    const trash = `${this.economy.wallet}`;
    if (this.trashText.text !== trash) {
      this.trashText.setText(trash);
      // Little "pulse" so you notice the number change.
      this.tweens.killTweensOf(this.trashText);
      this.trashText.setScale(1.25);
      this.tweens.add({ targets: this.trashText, scale: 1, duration: 180, ease: 'Quad.easeOut' });
    }
    const bonks = `${this.bonks}`;
    if (this.bonksText.text !== bonks) this.bonksText.setText(bonks);
  }

  /** "12 left" under the wave number. Only touches the text when the number changes. */
  private updateLeftCounter(): void {
    const left = this.waves.remainingToSpawn + this.aliveCount();
    const label = this.phase === 'fighting' || this.phase === 'banner' ? `${left} left` : '';
    if (this.leftText.text !== label) this.leftText.setText(label);
  }
}
