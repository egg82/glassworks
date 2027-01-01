import { CLEAR_GLASS } from '../../data/colours.ts';
import type { World } from '../world.ts';
import { colourOf, type Newcomer } from './newcomers.ts';

/** Puts rockets in one plain bottle of a room that is already made, and in one that shows a colour the room owes only if there is no other. Its glass is clear, so that they can be seen. */
export function placeRockets({ glass, kit }: World, owes: readonly Newcomer[]): void {
  const bottles = glass.filter(g => g.kind === 'bottle'), bottle = bottles.find(g => !owes.includes(colourOf(g.hue))) ?? bottles[0];
  if (kit.rockets && bottle) Object.assign(bottle, { rockets: kit.rockets, hue: CLEAR_GLASS });
}
