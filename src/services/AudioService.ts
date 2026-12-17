import Phaser from 'phaser';
import { SYNTH_RECIPES, type SfxKey } from '../assets/SynthSounds';
import { SaveManager } from './SaveManager';

/**
 * All game sound goes through here, so the Sound on/off setting is respected
 * everywhere and real audio files can replace the placeholders later.
 *
 * Usage: `GameAudio.play(SFX.bonk)`
 */
class AudioServiceImpl {
  private game: Phaser.Game | null = null;
  private master: GainNode | null = null;
  /** When each sound last played, to stop rapid repeats turning into noise. */
  private lastPlayed = new Map<SfxKey, number>();

  /** Minimum ms between two plays of the same sound. */
  private static readonly MIN_GAP_MS: Partial<Record<SfxKey, number>> = {
    sfx_chomp: 120,
    sfx_bonk: 30,
    sfx_shoot: 60,
    sfx_woof: 300,
    sfx_boing: 50,
    sfx_zap: 60,
    sfx_tink: 60,
    sfx_poof: 60,
  };

  /** Called once from PreloadScene. */
  init(game: Phaser.Game): void {
    this.game = game;
  }

  play(key: SfxKey): void {
    if (!this.game || !SaveManager.data.settings.sound) return;

    // Throttle.
    const now = performance.now();
    const gap = AudioServiceImpl.MIN_GAP_MS[key] ?? 0;
    if (now - (this.lastPlayed.get(key) ?? -Infinity) < gap) return;
    this.lastPlayed.set(key, now);

    // Prefer a real audio file if one was loaded under this key.
    if (this.game.cache.audio.exists(key)) {
      this.game.sound.play(key);
      return;
    }

    // Otherwise synthesize it. We share Phaser's AudioContext so its
    // "unlock audio on first tap" handling (needed on iOS) covers us too.
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    SYNTH_RECIPES[key](ctx, this.getMaster(ctx), ctx.currentTime);
  }

  private getContext(): AudioContext | null {
    const sound = this.game?.sound;
    if (sound instanceof Phaser.Sound.WebAudioSoundManager) return sound.context;
    return null; // HTML5 audio / no audio: synth sounds unavailable
  }

  private getMaster(ctx: AudioContext): GainNode {
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(ctx.destination);
    }
    return this.master;
  }
}

export const GameAudio = new AudioServiceImpl();
