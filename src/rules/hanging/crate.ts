import { CRATE } from '../../data/crate.ts';
import { BEAM } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, shuffled, type Dice } from '../random.ts';
import type { Glass } from '../world.ts';
import { addGlass } from './hang.ts';
import { tie } from './ropes.ts';
import type { Hung } from './set-piece.ts';

/** A crate on two ropes with bottles packed in it. They aren't in the room until it bursts, but count as hung. */
export function layCrate(dice: Dice): Hung {
  const { half, tall, tiedIn, board } = CRATE, y = between(dice, ...CRATE.y);
  return { width: 2 * half, noPegs: [0, 2 * half], hang(w, left) {
    const crate = Object.assign(addGlass(w, 'crate', left + half, y), { piece: null, bare: true }), hues = shuffled(w.dice, [...w.kit.colours]);
    for (const x of [tiedIn - half, half - tiedIn]) tie(w, { on: null, x: crate.x + x, y: BEAM }, { on: crate, x, y: -tall });
    const packed = Array.from({ length: w.kit.crate }, (_, i): Glass =>
      Object.assign(addGlass(w, 'bottle', (i - (w.kit.crate - 1) / 2) * CRATE.apart, tall - board - SHAPES.bottle.foot), { bare: true, hue: hues[i % hues.length]! }));
    w.glass = w.glass.filter(g => !packed.includes(g));
    Object.assign(crate, { packed });
  } };
}
