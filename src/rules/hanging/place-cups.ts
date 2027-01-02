import { CHINA } from '../../data/china.ts';
import type { Slot } from './set-piece.ts';

/** Deals teacups to some of these places for thin glass. Returns those that got one. */
export function dealCups(places: readonly Slot[]): Slot[] {
  const cups = places.slice(0, CHINA.cups);
  for (const s of cups) s.kind = 'chinaCup';
  return cups;
}
