import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

/** The furnace is at the right. */
const RIGHT = .6;

/** The furnace door going up on its chain, and the fire breathing in. */
export function doorOpens(voices: Voices): void {
  voices.hiss(0, .36, .10, 620, 2.2, 'bandpass', .12);
  voices.tone(92, 0, .34, .035, RIGHT, 'sawtooth', 138, .05);
  for (let i = 0; i < 6; i++) voices.play('tick', .07, .42 * jitter(.2), RIGHT, .03 + i * .05);
  voices.hiss(.16, .75, .20, 190, .7, 'bandpass', .16);
}

/** The iron door dropping on its sill. `hard` is 1 for a full fall and less for a rebound. */
export function doorShuts(voices: Voices, hard: number): void {
  voices.play('thud', .75 * hard, .62, RIGHT);
  voices.hiss(0, .05, .26 * hard, 2100, .8);
  // iron rings in tones that don't belong together
  for (const [note, lasts, level] of [[173, 1.1, .10], [294, .85, .075], [447, .6, .055], [711, .42, .04], [1163, .25, .026]] as const) voices.tone(note * jitter(.01), 0, lasts * (.4 + .6 * hard), level * hard, RIGHT);
}

/** A flame on the wall catching, each a little higher than the one below. */
export function flameCatches(voices: Voices, i: number): void {
  voices.hiss(0, .16, .10, 900 + 260 * i, 1.1, 'bandpass', .02);
  voices.tone(330 * 1.189 ** i, .01, .14, .018, RIGHT, 'sine', 0, .02);
}

/** Ropes creaking over the beam while the glass goes up or down for this long. */
export function ropesRun(voices: Voices, seconds: number, down: boolean): void {
  for (let at = .02; at < seconds; at += .075 + Math.random() * .06) {
    const note = (down ? 118 : 148) * jitter(.22), late = at / seconds, pan = Math.random() * 1.2 - .6;
    voices.tone(note, at, .085, .016 * (1 - .5 * late), pan, 'sawtooth', note * (down ? .86 : 1.18), .02);
    voices.hiss(at, .06, .022, 1500 * jitter(.3), 5, 'bandpass', .015);
  }
}

/** The beam takes the weight of something giant. */
export function groans(voices: Voices, pan: number): void {
  voices.play('thud', .4, .5, pan);
  ropesRun(voices, .2, true);
}

/** The glass has come down: the ropes take its weight, and here and there two pieces touch. */
export function arrives(voices: Voices): void {
  voices.play('thud', .20, .85, 0);
  for (let i = 0; i < 5; i++) voices.tone(1500 * 2 ** (Math.random() * .9), .02 + Math.random() * .22, .22, .011, Math.random() * 1.4 - .7);
}

/** The hammer laid down on stone. */
export function toolDown(voices: Voices): void {
  voices.play('thud', .26, 1.25, -.1, .34);
  voices.play('tick', .10, .5, -.1, .40);
}

/** A press on the brass plate. */
export function platePressed(voices: Voices): void {
  voices.play('thud', .22, 2.1, 0);
  voices.tone(587, 0, .5, .045, 0);
  voices.tone(1411, 0, .22, .016, 0);
}

/** One more counted. */
export function counts(voices: Voices, share: number): void { voices.play('tick', .06, .8 + share * .6, 0); }
