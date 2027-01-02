import { CLEAR_GLASS } from '../../data/colours.ts';
import { CRATE } from '../../data/crate.ts';
import type { KindName } from '../../data/glass.ts';
import { BEAM } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, pick, roll, shuffled, type Dice } from '../random.ts';
import { addGlass } from './hang.ts';
import { tie } from './ropes.ts';
import type { Glass, World } from '../world.ts';
import type { Hung } from './set-piece.ts';

/** What one of the bottles is: full of rockets, or a jar full of steel balls, if the player has those, and otherwise a jar of thick glass. */
function special({ kit, dice }: World): { kind: KindName } & Partial<Glass> {
  const has = [...(kit.rockets ? [{ kind: 'bottle', rockets: kit.rockets, hue: CLEAR_GLASS } as const] : []), ...(kit.balls ? [{ kind: 'jar', balls: true } as const] : [])];
  return has.length ? pick(dice, has) : { kind: 'jar' };
}

/** A crate on two ropes with bottles packed in it. They aren't in the room until it bursts, but count as hung. */
export function layCrate(dice: Dice): Hung {
  const { half, tall, tiedIn, board } = CRATE, y = between(dice, ...CRATE.y);
  return { width: 2 * half, noPegs: [0, 2 * half], hang(w, left) {
    const crate = Object.assign(addGlass(w, 'crate', left + half, y), { piece: null, bare: true }), hues = shuffled(w.dice, [...w.kit.colours]);
    for (const x of [tiedIn - half, half - tiedIn]) tie(w, { on: null, x: crate.x + x, y: BEAM }, { on: crate, x, y: -tall });
    const many = w.kit.crate, one = w.kit.crateHolds ? { at: Math.floor(roll(w.dice) * many), is: special(w) } : null;
    const packed = Array.from({ length: many }, (_, i) => {
      const is = one?.at === i ? one.is : { kind: 'bottle' as const };
      return Object.assign(addGlass(w, is.kind, (i - (many - 1) / 2) * CRATE.apart, tall - board - SHAPES[is.kind].foot), { bare: true as const, hue: hues[i % hues.length]!, ...is });
    });
    w.glass = w.glass.filter(g => !packed.some(p => p === g));
    Object.assign(crate, { packed });
  } };
}
