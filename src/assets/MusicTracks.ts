/**
 * Placeholder background music, written as note data and played by a tiny
 * synthesizer in MusicService (no audio files needed).
 *
 * To use real music instead, load a file in AssetLoader.loadAssetFiles()
 * under the same key, e.g. `scene.load.audio(MUSIC.game, 'assets/game.mp3')`.
 * MusicService automatically prefers a loaded file and loops it.
 *
 * Notes are MIDI numbers (60 = middle C, +1 = one semitone up); null = rest.
 * Each array entry is one eighth note.
 */

export const MUSIC = {
  menu: 'music_menu',
  game: 'music_game',
} as const;

export type MusicKey = (typeof MUSIC)[keyof typeof MUSIC];

export interface Track {
  bpm: number;
  bass: (number | null)[];
  lead: (number | null)[];
  /** k = kick, s = snare, h = hi-hat, '.' = nothing. Same length as bass/lead. */
  drums: string;
}

const _ = null;

export const TRACKS: Record<MusicKey, Track> = {
  /** Laid-back loop for menus: C – Am – F – G. */
  [MUSIC.menu]: {
    bpm: 92,
    bass: [
      48, _, _, _, 55, _, 52, _,
      45, _, _, _, 52, _, 48, _,
      41, _, _, _, 48, _, 45, _,
      43, _, _, _, 50, _, 47, _,
    ],
    lead: [
      72, _, 76, _, 79, _, 76, _,
      72, _, _, _, 69, _, _, _,
      69, _, 72, _, 77, _, 76, _,
      74, _, _, _, 71, _, _, _,
    ],
    drums: 'k.h.s.h.' + 'k.h.s.h.' + 'k.h.s.h.' + 'k.h.shhh',
  },

  /** Sneaky, bouncy minor-key loop for gameplay: Am – F – C – E. */
  [MUSIC.game]: {
    bpm: 132,
    bass: [
      45, _, 45, _, 52, _, 45, 52,
      41, _, 41, _, 48, _, 41, 48,
      48, _, 48, _, 43, _, 48, 43,
      40, _, 40, _, 47, _, 44, 47,
    ],
    lead: [
      69, _, 72, _, 76, _, 74, 72,
      72, _, _, 69, _, _, 65, _,
      67, _, 72, _, 76, _, 79, 76,
      74, _, 71, _, 68, _, _, _,
    ],
    drums: 'khshkksh' + 'khshkksh' + 'khshkksh' + 'khshksss',
  },
};
