import type { Kit } from '../../data/kit.ts';
import { NEW_GLASS } from '../../data/rooms.ts';
import { pick } from '../random.ts';
import { SET_PIECES, type SetName } from './sets.ts';

/** A new kind of glass whose room it is, or null in the workshop's own, which has none of them. */
export type Lead = (typeof NEW_GLASS)[number] | null;

/** The new kind that something owed hangs with: a way to hang china goes with the china, and all else with itself. */
const goesWith = (owed: string): string => (SET_PIECES[owed as SetName]?.china ? 'china' : owed);

/**
 * Whose room this is. The rooms go round: one for each new kind that the kit has and one for the workshop, in a new order each round, and never
 * one twice in a row. A kind that is owed goes first. `led` is who has led in this round, latest first. It is drawn apart from the room's own dice.
 */
export function leadOf(seed: number, kit: Kit, owes: readonly string[], led: readonly Lead[]): Lead {
  const kinds = NEW_GLASS.filter(n => kit[n]), all: Lead[] = [null, ...kinds], owed = kinds.findLast(n => owes.some(o => goesWith(o) === n));
  if (owed || !kinds.length) return owed ?? null;
  const left = all.filter(n => !led.includes(n));
  return pick({ state: (seed ^ 0x3c6ef372) >>> 0 }, left.length ? left : all.filter(n => n !== led[0]));
}

/** Who has led in the round once this one has too. One that leads again begins the next round. */
export const ledAfter = (leads: Lead, led: readonly Lead[]): Lead[] => (led.includes(leads) ? [leads] : [leads, ...led]);

/** The kit for a room that this one leads: no other new kind hangs in it. */
export const ledBy = (kit: Kit, leads: Lead): Kit => ({ ...kit, ...Object.fromEntries(NEW_GLASS.filter(n => n !== leads).map(n => [n, 0])) });
