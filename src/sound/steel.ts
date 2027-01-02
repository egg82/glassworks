/** Steel balls: out of the jar, into their places on the wall, thrown, and meeting things. */

import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

/** A small hard ball rings at these multiples, high and short. */
const RINGS = [[1, 1], [2.76, .5], [5.4, .2]] as const;

function ring(voices: Voices, frequency: number, level: number, length: number, pan: number, after = 0): void {
  for (const [multiple, share] of RINGS) voices.tone(frequency * multiple, after, length / multiple ** .5, level * share, pan);
}

/** A handful of balls let go at once, knocking together as they leave the jar. */
export function spill(voices: Voices, pan: number): void {
  for (const at of [.02, .06, .09, .15, .19, .27]) {
    voices.play('tick', .16, .6 * jitter(.3), pan, at);
    ring(voices, 1900 * jitter(.25), .05, .12, pan, at);
  }
}

/** One dropping into a burner's cup. */
export function cup(voices: Voices, pan: number): void {
  voices.play('tick', .22, .5 * jitter(.1), pan);
  ring(voices, 1250 * jitter(.06), .06, .22, pan);
}

/** A ball leaving the hand: a short low rush, and nothing that could be taken for the hammer's swish. */
export function hurl(voices: Voices, pan: number): void {
  voices.hiss(0, .13, .16, 380, .9, 'bandpass', .015);
  voices.play('thud', .16, 1.5 * jitter(.1), pan);
}

/** Steel on glass: a harder, drier knock than glass on glass. What the glass does about it is heard on its own. */
export function onGlass(voices: Voices, speed: number, pan: number): void {
  const force = Math.min(1, speed / 1800);
  voices.play('tick', .10 + .30 * force, .55 * jitter(.1), pan);
  ring(voices, 2300 * jitter(.1), .03 + .06 * force, .07, pan);
}

/** Steel on stone or brick: a knock with a little ring in it. */
export function onStone(voices: Voices, speed: number, pan: number, floor: boolean): void {
  const force = Math.min(1, speed / 1600);
  voices.play('thud', .04 + .30 * force, (floor ? 1.25 : 1.6) * jitter(.1), pan);
  ring(voices, 1500 * jitter(.12), .01 + .05 * force, .16, pan);
}

/** The burners lighting again: a soft catch of gas, low and to the right, where they are. */
export function relit(voices: Voices, pan: number): void {
  voices.hiss(0, .32, .13, 460, .7, 'bandpass', .05);
  voices.tone(98, .02, .28, .07, pan, 'sine', 147, .06);
}

/** Gold goes from one piece to another: two small chimes, as it gets there. */
export function goldGoes(voices: Voices): void {
  for (const [i, high] of [1760, 2349].entries()) voices.chime(high, .2 + i * .07, .6, .04);
}
