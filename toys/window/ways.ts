import type { Voices } from '../../src/sound/voices.ts';

/** Seconds from the press to the clunk, and to the click, for every way. */
export const CLUNK = 0.5;
export const CLICK = 0.78;
/** How many leaves of lead close round a pane. */
export const LEAVES = 8;
export const WAYS = ['Slides along a groove', 'Turns like a key', 'Lead closes round it'] as const;

const SCALE = [0, 2, 4, 7, 9];
/** Each pane has a note of its own, up two octaves of the scale that the breaking glass climbs. */
const noteOf = (i: number) => 293.66 * 2 ** ((SCALE[i % 5]! + 12 * Math.floor(i / 5)) / 12);

/** Slide, clunk, click, and then the pane rings. All of it is timed from the press. */
export function play(voices: Voices, way: number, pane: number, pan: number): void {
  if (way === 0) {
    voices.hiss(0, CLUNK, 0.09, 850, 1.2, 'bandpass', 0.2);
    voices.hiss(0.02, CLUNK - 0.04, 0.035, 2600, 2, 'bandpass', 0.3);
  } else if (way === 1) {
    voices.hiss(0, CLUNK, 0.07, 600, 0.9, 'bandpass', 0.3);
    for (let k = 1; k < 5; k++) voices.play('tick', 0.22 + k * 0.03, 0.55 + k * 0.05, pan, CLUNK + (k * (CLICK - CLUNK)) / 5);
  } else for (let k = 0; k < LEAVES; k++) voices.play('tick', 0.3, 0.7 + k * 0.05, pan, 0.03 + (k * (CLUNK - 0.12)) / LEAVES);
  voices.play('thud', 0.42, 1.25, pan, CLUNK);
  voices.tone(118, CLUNK, 0.14, 0.2, pan, 'triangle', 72);
  voices.play('tick', 0.75, 0.62, pan, CLICK - 0.012);
  voices.play('crack', 0.16, 1.9, pan, CLICK);
  voices.tone(1650, CLICK, 0.035, 0.09, pan, 'square', 900);
  voices.chime(noteOf(pane), CLICK + 0.03, 2.6, 0.13);
  voices.chime(noteOf(pane) * 2, CLICK + 0.05, 1.4, 0.03);
}
