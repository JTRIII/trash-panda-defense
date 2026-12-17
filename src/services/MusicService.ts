import Phaser from 'phaser';
import { TRACKS, type MusicKey, type Track } from '../assets/MusicTracks';
import { SaveManager } from './SaveManager';

/**
 * Plays looping background music and respects the Music on/off setting.
 *
 * Usage:  Music.play(MUSIC.game)   Music.stop()
 *
 * If a real audio file was loaded under the track's key, that file is looped.
 * Otherwise the note data in MusicTracks.ts is played by a small synthesizer
 * using a "look-ahead scheduler": every 25 ms we schedule any notes due in the
 * next 150 ms. That keeps timing tight even if the game stutters.
 */
class MusicServiceImpl {
  private game: Phaser.Game | null = null;
  private current: MusicKey | null = null;
  private gain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  /** Used when playing a real audio file instead of the synth. */
  private fileSound: Phaser.Sound.BaseSound | null = null;

  private static readonly VOLUME = 0.22;

  init(game: Phaser.Game): void {
    this.game = game;
  }

  /** Start a track (does nothing if it's already playing). */
  play(key: MusicKey): void {
    if (this.current === key && (this.timer !== null || this.fileSound?.isPlaying)) return;
    this.stopPlayback();
    this.current = key;
    if (!SaveManager.data.settings.music || !this.game) return;

    if (this.game.cache.audio.exists(key)) {
      this.fileSound = this.game.sound.add(key, { loop: true, volume: MusicServiceImpl.VOLUME * 2 });
      this.fileSound.play();
      return;
    }

    this.step = 0;
    this.nextTime = 0;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop(): void {
    this.stopPlayback();
    this.current = null;
  }

  /** Call after the Music setting changes. */
  refreshSetting(): void {
    const key = this.current;
    this.stopPlayback();
    if (key && SaveManager.data.settings.music) {
      this.current = null;
      this.play(key);
    }
  }

  // ---------------------------------------------------------------------------

  private stopPlayback(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.fileSound?.destroy();
    this.fileSound = null;
    // Fade out anything already scheduled, then start a fresh output node next time.
    if (this.gain) {
      const ctx = this.gain.context;
      this.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      const old = this.gain;
      window.setTimeout(() => old.disconnect(), 500);
      this.gain = null;
    }
  }

  private getContext(): AudioContext | null {
    const sound = this.game?.sound;
    return sound instanceof Phaser.Sound.WebAudioSoundManager ? sound.context : null;
  }

  /** Schedule every note that falls in the next 150 ms. */
  private schedule(): void {
    const ctx = this.getContext();
    if (!ctx || !this.current) return;
    // Before the first tap (mobile) or while the tab is hidden, audio is suspended: wait.
    if (ctx.state !== 'running') {
      this.nextTime = 0;
      return;
    }
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.gain.value = MusicServiceImpl.VOLUME;
      this.gain.connect(ctx.destination);
    }

    const track = TRACKS[this.current];
    const stepSecs = 60 / track.bpm / 2; // eighth notes
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;

    while (this.nextTime < ctx.currentTime + 0.15) {
      this.playStep(ctx, track, this.step, this.nextTime, stepSecs);
      this.nextTime += stepSecs;
      this.step = (this.step + 1) % track.bass.length;
    }
  }

  private playStep(ctx: AudioContext, track: Track, i: number, t: number, len: number): void {
    const out = this.gain!;
    const bass = track.bass[i];
    const lead = track.lead[i];
    if (bass !== null) note(ctx, out, t, bass, len * 1.8, 'triangle', 0.5);
    if (lead !== null) note(ctx, out, t, lead, len * 0.9, 'square', 0.09);
    switch (track.drums[i]) {
      case 'k':
        kick(ctx, out, t);
        break;
      case 's':
        hiss(ctx, out, t, 0.12, 0.18, 1800);
        break;
      case 'h':
        hiss(ctx, out, t, 0.03, 0.07, 9000);
        break;
    }
  }
}

// ---------------------------------------------------------------------------
// Instruments
// ---------------------------------------------------------------------------

const mtof = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function note(ctx: AudioContext, out: AudioNode, t: number, midi: number, dur: number, type: OscillatorType, vol: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = mtof(midi);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function kick(ctx: AudioContext, out: AudioNode, t: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + 0.17);
}

/** Noise burst through a filter: snares and hi-hats. */
function hiss(ctx: AudioContext, out: AudioNode, t: number, dur: number, vol: number, freq: number): void {
  const length = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = freq > 5000 ? 'highpass' : 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(out);
  src.start(t);
}

export const Music = new MusicServiceImpl();
