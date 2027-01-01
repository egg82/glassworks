import { CLEAR_GLASS } from '../../data/colours.ts';
import { pick } from '../random.ts';
import type { Glass, World } from '../world.ts';
import { colourOf, type Newcomer } from './newcomers.ts';

/** Makes a plain bottle the milk. To the rules it stays what it was. */
export function toMilk(bottle: Glass): void {
  bottle.kind = 'milk';
  bottle.hue = CLEAR_GLASS;
}

/**
 * Makes one of a room's bottles the milk, unless it `hung` in the last room as well. It has dice of its own, so the rest of the room is as it
 * would be without it. A bottle that shows a colour the room owes stays as it is, and a room with no other has no milk.
 * Only about three rooms in ten have a plain bottle, so with every such room that may have it, it is in about one in four.
 */
export function placeMilk({ glass }: World, seed: number, owes: readonly Newcomer[], hung: readonly string[]): void {
  const dice = { state: (seed ^ 0x51ab7e39) >>> 0 }, bottles = glass.filter(g => g.kind === 'bottle' && !g.rockets && !owes.includes(colourOf(g.hue)));
  if (bottles.length && !hung.includes('milk')) toMilk(pick(dice, bottles));
}
