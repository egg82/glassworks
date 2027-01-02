import type { Kit } from '../../data/kit.ts';
import { ROOM } from '../../data/rooms.ts';
import { pick, roll } from '../random.ts';
import { bigsOf, hasTwo, type Newcomer } from './newcomers.ts';
import type { SetName } from './set-piece.ts';
import { SET_PIECES } from './sets.ts';

/** Which big one a room has, if the kit hangs any: a showpiece or the first of all if the room owes that, and after that any, but never the same three times running while there is another. It is drawn apart from the room's own dice, so that nothing else in the room hangs on it. */
export function bigOne(seed: number, kit: Kit, owes: readonly Newcomer[], [last, before]: readonly string[]): SetName | null {
  const all = bigsOf(kit), first = all.find(b => SET_PIECES[b].showpiece && owes.includes(b)) ?? all[0];
  if (!first || owes.includes(first) || all.length === 1) return first ?? null;
  return pick({ state: seed ^ 0x51ed270b }, all.filter(b => b !== last || b !== before));
}

/** A second big one takes the place of some of the pieces. */
export const withLess = (kit: Kit): Kit => ({ ...kit, pieces: [Math.max(0, kit.pieces[0] - ROOM.forSecondBig), kit.pieces[1]] });

/** A second big one beside it, now and then, and for sure where that is owed. It is drawn apart too. */
export function besideBig(seed: number, kit: Kit, owes: readonly Newcomer[], big: SetName | null): SetName[] {
  const others = bigsOf(kit).filter(b => b !== big), dice = { state: seed ^ 0x2c1b3c6d };
  return big && hasTwo(kit) && others.length && (roll(dice) < ROOM.twoBig || owes.includes('twoBig')) ? [big, pick(dice, others)] : big ? [big] : [];
}
