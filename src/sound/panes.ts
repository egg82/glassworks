import type { Voices } from './voices.ts';

/** When the pieces of a pane land, in seconds from its press, with how many land together, and when it snaps home. */
export interface Landings { clinks: readonly { at: number; many: number }[]; home: number }

const SCALE = [0, 2, 4, 7, 9];
/** Each pane has a note of its own, up two octaves of the scale that the breaking glass climbs. Below 0 the scale carries on down. */
const noteOf = (i: number) => 293.66 * 2 ** ((SCALE[((i % 5) + 5) % 5]! + 12 * Math.floor(i / 5)) / 12);

/** Glass set down against glass: a small ring with a brighter one over it, and the touch itself. */
function clink(voices: Voices, note: number, pan: number, at: number, level: number): void {
  voices.tone(note, at, 0.16, 0.036 * level, pan);
  voices.tone(note * 2.76, at, 0.07, 0.016 * level, pan);
  voices.play('tick', 0.11 * level, 1.5, pan, at);
}

/** A pane seating like a wooden piece, with a little weight under it. */
function snap(voices: Voices, pan: number, at: number): void {
  voices.play('thud', 0.5, 1.9, pan, at);
  voices.tone(430, at, 0.055, 0.17, pan, 'triangle', 250);
  voices.hiss(at, 0.035, 0.13, 1500, 1);
  voices.tone(104, at, 0.13, 0.14, pan, 'triangle', 66);
}

/** A pane rings on its own note, just after it snaps. */
function ring(voices: Voices, pane: number, home: number): void {
  voices.chime(noteOf(pane), home + 0.05, 2.6, 0.13);
  voices.chime(noteOf(pane) * 2, home + 0.07, 1.4, 0.03);
}

/** How far ahead a landing is handed over, in seconds. Many panes at once would run out of voices if each played everything at its press. */
const AHEAD = 0.1;

/** What the round window sounds like. */
export class PaneSounds {
  private voices: Voices;
  /** How many of a filling pane's sounds have been played. */
  private heard = new Map<number, number>();

  constructor(voices: Voices) { this.voices = voices; }

  /** The view moves in to the window, or back. */
  turn(close: boolean): void { this.voices.hiss(0, 0.32, 0.03, close ? 500 : 380, 0.8, 'bandpass', 0.14); }

  /** The furnace answers a press at once with a roar. */
  press(pane: number): void {
    this.heard.set(pane, 0);
    this.voices.hiss(0, 0.42, 0.10, 520, 0.7, 'bandpass', 0.03);
    this.voices.hiss(0, 0.30, 0.09, 160, 0.8, 'bandpass', 0.02);
  }

  /** A pane that can't be set yet, or a trap that is taken down or put back. */
  knock(): void { this.voices.play('thud', 0.2, 1.6, 0); }

  /** Plays what is due soon in a filling pane, `age` seconds after its press. */
  fill(pane: number, pan: number, age: number, { clinks, home }: Landings): void {
    const { voices } = this, last = clinks.length - 1;
    let heard = this.heard.get(pane) ?? Infinity;
    for (; heard <= last && clinks[heard]!.at < age + AHEAD; heard++) {
      const { at, many } = clinks[heard]!, wait = at - age;
      if (wait > -AHEAD) clink(voices, noteOf(pane - Math.round((1 - heard / last) * 9)) * 4, pan, Math.max(0, wait), Math.sqrt(many) * (heard % 3 ? 0.8 : 1));
    }
    if (heard === clinks.length && home < age + AHEAD) {
      heard = Infinity;
      if (home - age > -AHEAD) { snap(voices, pan, Math.max(0, home - age)); ring(voices, pane, Math.max(0, home - age)); }
    }
    this.heard.set(pane, heard);
  }
}
