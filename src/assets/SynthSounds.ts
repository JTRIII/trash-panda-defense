/**
 * Placeholder sound effects, generated on the fly with the Web Audio API
 * (no audio files needed). Each recipe plays one short sound.
 *
 * To use real sound files instead, load them in AssetLoader.loadAssetFiles()
 * with the same key, e.g. `scene.load.audio(SFX.bonk, 'assets/bonk.mp3')`.
 * AudioService automatically prefers a loaded file over the recipe here.
 */

export const SFX = {
  bonk: 'sfx_bonk',
  thud: 'sfx_thud',
  chomp: 'sfx_chomp',
  waveStart: 'sfx_wave_start',
  waveClear: 'sfx_wave_clear',
  gameOver: 'sfx_game_over',
  shoot: 'sfx_shoot',
  splash: 'sfx_splash',
  woof: 'sfx_woof',
  click: 'sfx_click',
  buy: 'sfx_buy',
  boing: 'sfx_boing',
  zap: 'sfx_zap',
  tink: 'sfx_tink',
  poof: 'sfx_poof',
  steal: 'sfx_steal',
  roar: 'sfx_roar',
} as const;

export type SfxKey = (typeof SFX)[keyof typeof SFX];

type Recipe = (ctx: AudioContext, out: AudioNode, t: number) => void;

/** Random pitch wobble so repeated sounds don't get annoying. */
const vary = (amount = 0.1) => 1 + (Math.random() * 2 - 1) * amount;

export const SYNTH_RECIPES: Record<SfxKey, Recipe> = {
  /** Cartoon "bonk": a fast downward pitch slide plus a little click of noise. */
  [SFX.bonk]: (ctx, out, t) => {
    const p = vary(0.12);
    tone(ctx, out, t, { type: 'triangle', from: 720 * p, to: 140 * p, duration: 0.14, volume: 0.55 });
    tone(ctx, out, t, { type: 'square', from: 360 * p, to: 90 * p, duration: 0.09, volume: 0.12 });
    noise(ctx, out, t, { duration: 0.04, volume: 0.35, filter: 2500 });
  },

  /** Duller hit for tough raccoons that didn't go flying yet. */
  [SFX.thud]: (ctx, out, t) => {
    const p = vary(0.08);
    tone(ctx, out, t, { type: 'sine', from: 260 * p, to: 70 * p, duration: 0.12, volume: 0.6 });
    noise(ctx, out, t, { duration: 0.05, volume: 0.2, filter: 900 });
  },

  /** Raccoon gnawing the can: quiet metallic clank. */
  [SFX.chomp]: (ctx, out, t) => {
    noise(ctx, out, t, { duration: 0.05, volume: 0.12, filter: 4000 });
    tone(ctx, out, t, { type: 'square', from: 190 * vary(), to: 160, duration: 0.05, volume: 0.05 });
  },

  /** Two rising beeps: "here they come!" */
  [SFX.waveStart]: (ctx, out, t) => {
    tone(ctx, out, t, { type: 'square', from: 440, to: 440, duration: 0.12, volume: 0.12 });
    tone(ctx, out, t + 0.16, { type: 'square', from: 660, to: 660, duration: 0.18, volume: 0.12 });
  },

  /** Happy little arpeggio. */
  [SFX.waveClear]: (ctx, out, t) => {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone(ctx, out, t + i * 0.08, { type: 'triangle', from: f, to: f, duration: 0.16, volume: 0.3 }),
    );
  },

  /** Slingshot "thwip": quick rising twang. */
  [SFX.shoot]: (ctx, out, t) => {
    tone(ctx, out, t, { type: 'triangle', from: 300 * vary(), to: 900, duration: 0.07, volume: 0.2 });
    noise(ctx, out, t, { duration: 0.03, volume: 0.08, filter: 3000 });
  },

  /** Sprinkler "pssshh": a longer, soft burst of noise. */
  [SFX.splash]: (ctx, out, t) => {
    noise(ctx, out, t, { duration: 0.45, volume: 0.22, filter: 5000 });
  },

  /** Dog "woof": two quick low barks. */
  [SFX.woof]: (ctx, out, t) => {
    const p = vary(0.08);
    tone(ctx, out, t, { type: 'sawtooth', from: 420 * p, to: 160 * p, duration: 0.11, volume: 0.18 });
    tone(ctx, out, t + 0.14, { type: 'sawtooth', from: 460 * p, to: 170 * p, duration: 0.12, volume: 0.18 });
  },

  /** Fence bounce: springy "boing". */
  [SFX.boing]: (ctx, out, t) => {
    const p = vary(0.1);
    tone(ctx, out, t, { type: 'sine', from: 170 * p, to: 520 * p, duration: 0.16, volume: 0.28 });
    tone(ctx, out, t + 0.05, { type: 'triangle', from: 120 * p, to: 260 * p, duration: 0.14, volume: 0.15 });
  },

  /** Electric fence: crackly "bzzt". */
  [SFX.zap]: (ctx, out, t) => {
    noise(ctx, out, t, { duration: 0.14, volume: 0.22, filter: 7000 });
    tone(ctx, out, t, { type: 'sawtooth', from: 1400, to: 250, duration: 0.14, volume: 0.12 });
    tone(ctx, out, t + 0.03, { type: 'square', from: 2200, to: 1600, duration: 0.06, volume: 0.06 });
  },

  /** Pebble bouncing off a hard hat: high metallic "tink". */
  [SFX.tink]: (ctx, out, t) => {
    const p = vary(0.08);
    tone(ctx, out, t, { type: 'sine', from: 2600 * p, to: 2300 * p, duration: 0.12, volume: 0.18 });
    tone(ctx, out, t, { type: 'triangle', from: 3900 * p, to: 3500 * p, duration: 0.07, volume: 0.08 });
  },

  /** Ninja teleport: soft "fwoomp" of smoke. */
  [SFX.poof]: (ctx, out, t) => {
    noise(ctx, out, t, { duration: 0.18, volume: 0.18, filter: 1400 });
    tone(ctx, out, t, { type: 'sine', from: 500 * vary(), to: 1200, duration: 0.1, volume: 0.08 });
  },

  /** Bandit grabs your trash: sneaky little "yoink" slide up. */
  [SFX.steal]: (ctx, out, t) => {
    tone(ctx, out, t, { type: 'square', from: 300, to: 1100, duration: 0.18, volume: 0.1 });
    tone(ctx, out, t + 0.12, { type: 'square', from: 900, to: 1300, duration: 0.1, volume: 0.07 });
  },

  /** Boss arrives: low growly rumble. */
  [SFX.roar]: (ctx, out, t) => {
    tone(ctx, out, t, { type: 'sawtooth', from: 110, to: 55, duration: 0.8, volume: 0.22 });
    tone(ctx, out, t, { type: 'square', from: 165, to: 70, duration: 0.7, volume: 0.08 });
    noise(ctx, out, t, { duration: 0.5, volume: 0.15, filter: 600 });
  },

  /** UI button: short soft "tock". */
  [SFX.click]: (ctx, out, t) => {
    tone(ctx, out, t, { type: 'sine', from: 900, to: 600, duration: 0.05, volume: 0.25 });
  },

  /** Purchase: coin "cha-ching". */
  [SFX.buy]: (ctx, out, t) => {
    tone(ctx, out, t, { type: 'square', from: 988, to: 988, duration: 0.08, volume: 0.1 });
    tone(ctx, out, t + 0.08, { type: 'square', from: 1319, to: 1319, duration: 0.22, volume: 0.1 });
  },

  /** Sad descending "wah wah wah". */
  [SFX.gameOver]: (ctx, out, t) => {
    [392, 370, 349].forEach((f, i) =>
      tone(ctx, out, t + i * 0.3, { type: 'sawtooth', from: f, to: f * 0.97, duration: 0.28, volume: 0.12 }),
    );
    tone(ctx, out, t + 0.9, { type: 'sawtooth', from: 330, to: 280, duration: 0.7, volume: 0.12 });
  },
};

// ---------------------------------------------------------------------------
// Tiny synth building blocks
// ---------------------------------------------------------------------------

interface ToneOpts {
  type: OscillatorType;
  from: number;
  to: number;
  duration: number;
  volume: number;
}

/** One oscillator note that slides from `from` Hz to `to` Hz and fades out. */
function tone(ctx: AudioContext, out: AudioNode, t: number, o: ToneOpts): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = o.type;
  osc.frequency.setValueAtTime(o.from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + o.duration);
  gain.gain.setValueAtTime(o.volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.duration);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + o.duration + 0.02);
}

interface NoiseOpts {
  duration: number;
  volume: number;
  /** Low-pass cutoff in Hz: lower = duller. */
  filter: number;
}

/**
 * One second of white noise, made once and reused by every noisy sound
 * (making a fresh buffer for every bonk adds up on phones).
 */
let noiseBuffer: AudioBuffer | null = null;
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** A short burst of filtered white noise (clicks, hits, clanks). */
function noise(ctx: AudioContext, out: AudioNode, t: number, o: NoiseOpts): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = o.filter;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(o.volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.duration);
  src.connect(filter).connect(gain).connect(out);
  // Start at a random spot in the shared noise so repeats don't sound identical.
  src.start(t, Math.random() * Math.max(0, 1 - o.duration));
  src.stop(t + o.duration + 0.02);
}
