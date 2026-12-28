import type { Voices } from '../../src/sound/voices.ts';
import { noteOf, ring } from './ways.ts';

/** A ring for pane `pane`, `home` seconds from now. `before` holds the panes already set, the latest last. */
export interface Ring { name: string; sound: (voices: Voices, pane: number, home: number, before: number[]) => void }

/** A wet finger on the rim of a wine glass: no strike, and a slight waver from a second tone a few Hz above. */
function singing(voices: Voices, pane: number, home: number): void {
  const note = noteOf(pane);
  voices.tone(note, home, 3, .085, 0, 'sine', 0, .7);
  voices.tone(note + 3, home, 2.8, .031, 0, 'sine', 0, .8);
  voices.tone(note * 2.32, home, 2.2, .008, 0, 'sine', 0, .9);
}

/** A large glass bell, an octave down. Two tones 1.5 Hz apart beat as it fades. */
function low(voices: Voices, pane: number, home: number): void {
  const note = noteOf(pane), at = home + .05;
  voices.tone(note / 2, at, 4.2, .095, 0, 'sine', 0, .06);
  voices.tone(note / 2 + 1.5, at, 4.2, .067, 0, 'sine', 0, .06);
  voices.tone(note, at, 2.4, .03, 0, 'sine', 0, .06);
}

/** The pane's note, and under it the notes of the last panes set, swelling in one after another. */
function chord(voices: Voices, pane: number, home: number, before: number[]): void {
  const at = home + .05;
  voices.tone(noteOf(pane), at, 2.8, .11, 0, 'sine', 0, .03);
  voices.tone(noteOf(pane) * 2, at, 1.2, .018, 0, 'sine', 0, .03);
  // no more than three, each once and an octave or more down: ten quick panes would otherwise run out of tones
  [...new Set(before.map(k => k % 5).reverse())].slice(0, 3).forEach((k, i) => voices.tone(noteOf(k) / 2, at + .1 + .12 * i, 2.6, .022, 0, 'sine', 0, .6));
}

export const RINGS: readonly Ring[] = [
  { name: 'today\'s bell', sound: ring },
  { name: 'singing glass', sound: singing },
  { name: 'low bell', sound: low },
  { name: 'opening chord', sound: chord },
];
