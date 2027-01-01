/** Ropes letting go, the hammer, and things meeting that don't shatter. */

import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

/** A rope parting. `count` is how many have let go close together, this one included. */
export function snap(voices: Voices, count: number, pan: number): void {
  voices.play('crack', .20, 1.5 + count * .06, pan);
  voices.hiss(0, .05, .16, 3200, .8);
  voices.tone(150 + count * 14, 0, .11, .20, pan, 'triangle', 74);
  voices.hiss(.01, .5, .05, 900, .6, 'bandpass', .03);
}

/** A catch of wood and iron falling shut: two small dry knocks, the second lower. */
export function clack(voices: Voices, pan: number): void {
  voices.play('tick', .3, .42 * jitter(.08), pan);
  voices.play('thud', .14, 2.1 * jitter(.08), pan);
  voices.hiss(.045, .03, .12, 1500, 1.2, 'bandpass', .002);
}

/** The hammer meets glass. A bigger head than the plain one lands deeper: borrowed from thick glass coming down. */
export function hit(voices: Voices, pan: number, head: number): void {
  const heavy = head > 1;
  voices.play('thud', heavy ? .65 : .5, (heavy ? .62 : 1) * jitter(.12), pan);
}

/** A peg going off: a short dull bang, quieter than any break, so that the glass it breaks is what is heard. */
export function bang(voices: Voices, pan: number): void {
  voices.play('thud', .34, .8 * jitter(.1), pan);
  voices.hiss(0, .12, .10, 420, .7, 'bandpass', .004);
}

/** A snowflake going off: the bang of a peg, higher and quieter, with a little thin glass that climbs along a chain. */
export function pop(voices: Voices, chain: number, pan: number): void {
  voices.play('thud', .16, 1.7 * jitter(.1), pan);
  voices.play('small', .3, (1.5 + Math.min(14, chain) * .04) * jitter(.06), pan);
}

/** What was in broken glass landing: a wet slap, then the drops after it. */
export function splat(voices: Voices, pan: number): void {
  voices.tone(210 * jitter(.15), 0, .10, .16, pan, 'sine', 70);
  voices.hiss(0, .15, .15, 950 * jitter(.2), .8, 'bandpass', .006);
  voices.hiss(.05, .26, .06, 2100 * jitter(.2), 1.2, 'bandpass', .03);
}

export function swish(voices: Voices): void {
  voices.hiss(0, .12, .05, 700, 1.1, 'bandpass', .03);
}

export function crack(voices: Voices, pan: number, thick: boolean): void {
  voices.play('crack', thick ? .6 : .42, jitter(.2) * (thick ? .7 : 1), pan);
}

/** A glass joint giving way: a sharp crack, and the tube ringing for a moment. */
export function snapGlass(voices: Voices, pan: number): void {
  voices.play('crack', .5, 1.35 * jitter(.12), pan);
  voices.tone(1180 * jitter(.2), .003, .16, .07, pan);
}

/** Thick glass coming down whole: the floor's thump, and the vessel booming once. `force` runs from 0 to 1. */
export function thump(voices: Voices, force: number, pan: number): void {
  voices.play('thud', .35 + .55 * force, .62, pan);
  voices.play('crack', .30 * force, .62, pan);
  [1, 2.7].forEach((multiple, i) => {
    voices.tone(196 * jitter(.06) * multiple, .002, .34 / (1 + i), .10 * force / (1 + i), pan);
  });
}

/** Glass meeting glass clinks; glass meeting the floor or a wall only thuds. */
export function knock(voices: Voices, speed: number, pan: number, onGlass: boolean): void {
  const force = Math.min(1, speed / 900);
  if (!onGlass) {
    voices.play('thud', .30 * force + .05, .85, pan);
    return;
  }
  for (const [multiple, level] of [[1, .07], [2.3, .04]] as const) {
    voices.tone(1750 * jitter(.3) * multiple, 0, .12, level * (force + .25), pan);
  }
  voices.play('tick', .22 * force + .05, .8, pan);
}
