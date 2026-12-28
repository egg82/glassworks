/** The bolt and the burners. */

import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

/** The bolt leaving the furnace mouth: one short breath. */
export function breath(voices: Voices): void {
  voices.hiss(0, .18, .12, 700, .7, 'bandpass', .04);
}

/** A bolt that met nothing: embers scattering on brick. */
export function splash(voices: Voices, pan: number): void {
  voices.hiss(0, .2, .06, 2400, .8, 'bandpass', .01);
  for (const at of [0, .04, .09]) voices.play('tick', .07, .7 * jitter(.4), pan, at);
}

/** A fireball going off: a soft low gust, under the ropes it parts. */
export function whoomp(voices: Voices, pan: number): void {
  voices.hiss(0, .34, .16, 300, .7, 'bandpass', .02);
  voices.play('thud', .22, .55 * jitter(.1), pan);
}

/** A press with no burner lit: a cough of smoke. */
export function cough(voices: Voices): void {
  voices.hiss(0, .16, .12, 500, .8);
  voices.hiss(.11, .12, .08, 380, .8);
}

/** The furnace going out: a falling breath, and a few coals settling. */
export function lastBreath(voices: Voices): void {
  voices.hiss(0, .9, .22, 260, .7, 'bandpass', .03);
  for (const at of [.12, .3, .55]) voices.play('tick', .06, .5 * jitter(.3), .6, at);
}
