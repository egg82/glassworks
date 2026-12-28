import type { Voices } from '../../src/sound/voices.ts';

/** Seconds from the press until a pane that turns, or is closed in lead, is in its opening. */
export const CLUNK = 0.5;
/** Seconds from the press until any pane is home. */
export const CLICK = 0.78;
/** How many leaves of lead close round a pane. */
export const LEAVES = 8;

/** How a pane comes home. The shader knows them by number. */
export const WAY = { jigsaw: 0, key: 1, lead: 2, both: 3 } as const;
/** Fitting a pane like a jigsaw piece: when it touches the frame, when it has found its place, and when it is pressed. */
export const FIT = { jigsaw: [0.34, 0.62, 0.69], both: [0.25, 0.47, 0.7] } as const;
/** What the keys choose between for the long petals. The round panes always turn like a key. */
export const CHOICES = [{ name: 'Jigsaw', way: WAY.jigsaw }, { name: 'Jigsaw, then lead', way: WAY.both }, { name: 'Lead closes round it', way: WAY.lead }] as const;
export const SNAPS = ['wooden piece', 'glass in metal', 'heavy latch'] as const;

const SCALE = [0, 2, 4, 7, 9];
/** Each pane has a note of its own, up two octaves of the scale that the breaking glass climbs. */
const noteOf = (i: number) => 293.66 * 2 ** ((SCALE[i % 5]! + 12 * Math.floor(i / 5)) / 12);

/** A pane seating, three ways, each with a little weight under it. */
function snap(voices: Voices, which: number, pan: number): void {
  if (which === 0) {
    voices.play('thud', 0.5, 1.9, pan, CLICK);
    voices.tone(430, CLICK, 0.055, 0.17, pan, 'triangle', 250);
    voices.hiss(CLICK, 0.035, 0.13, 1500, 1);
  } else if (which === 1) {
    voices.play('tick', 0.8, 0.85, pan, CLICK);
    voices.play('crack', 0.14, 1.9, pan, CLICK);
    voices.tone(2150, CLICK, 0.05, 0.05, pan);
    voices.tone(640, CLICK, 0.08, 0.1, pan, 'triangle', 520);
  } else {
    voices.play('tick', 0.45, 0.7, pan, CLICK - 0.05);
    voices.play('thud', 0.6, 0.95, pan, CLICK);
    voices.play('tick', 0.7, 0.45, pan, CLICK);
    voices.tone(190, CLICK, 0.09, 0.14, pan, 'triangle', 120);
  }
  voices.tone(104, CLICK, 0.13, 0.14, pan, 'triangle', 66);
}

/** Everything a pane sounds like on its way home, timed from the press, and then it rings. */
export function play(voices: Voices, way: number, pane: number, pan: number, which: number): void {
  if (way === WAY.key) {
    voices.hiss(0, CLUNK, 0.07, 600, 0.9, 'bandpass', 0.3);
    voices.play('thud', 0.34, 1.25, pan, CLUNK);
    for (let k = 1; k < 5; k++) voices.play('tick', 0.22 + k * 0.03, 0.55 + k * 0.05, pan, CLUNK + (k * (CLICK - CLUNK)) / 5);
  } else if (way === WAY.lead) {
    for (let k = 0; k < LEAVES; k++) voices.play('tick', 0.3, 0.7 + k * 0.05, pan, 0.03 + (k * (CLUNK - 0.12)) / LEAVES);
  } else {
    // a short dry scrape of glass on lead: once each way, as it wiggles
    const [touch, found] = way === WAY.both ? FIT.both : FIT.jigsaw, half = (found - touch) / 2;
    voices.play('tick', 0.28, 1.15, pan, touch);
    voices.hiss(touch, half, 0.075, 3100, 1.6, 'bandpass', half * 0.4);
    voices.hiss(touch + half, half * 0.9, 0.055, 2500, 1.6, 'bandpass', half * 0.35);
    voices.hiss(touch, half * 1.8, 0.03, 900, 1.2, 'bandpass', half);
    if (way === WAY.both) for (let k = 0; k < 4; k++) voices.play('tick', 0.2, 0.8 + k * 0.06, pan, found + 0.03 + k * 0.05);
  }
  snap(voices, which, pan);
  voices.chime(noteOf(pane), CLICK + 0.05, 2.6, 0.13);
  voices.chime(noteOf(pane) * 2, CLICK + 0.07, 1.4, 0.03);
}
