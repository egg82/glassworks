import { FIZZ } from '../../data/fizz.ts';
import { BEAM } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, type Dice } from '../random.ts';
import { addGlass, addRack } from './hang.ts';
import { tie } from './ropes.ts';
import type { Hung } from './set-piece.ts';

/** Corked bottles side by side in a wooden rack on two ropes, with their feet half way down the board, whose upper half is in the dark. Each sets out its own way once it goes off. */
export function layBottleRack(dice: Dice): Hung {
  const { out, between: space, past, thick, posts, weight } = FIZZ.rack, { halfWidth, foot } = SHAPES.fizz, y = between(dice, ...FIZZ.rack.y);
  const step = 2 * halfWidth + space, half = (out.length * step - space) / 2 + past;
  return { width: 2 * half, noPegs: [0, 2 * half], hang(w, left) {
    const board = Object.assign(addRack(w, left + half, y, half, weight), { thick, posts }), up = -foot;
    for (const x of [-half, half]) tie(w, { on: null, x: board.x + x, y: BEAM }, { on: board, x, y: -posts });
    out.forEach((setsOut, i) => {
      const x = (i - (out.length - 1) / 2) * step;
      Object.assign(addGlass(w, 'fizz', board.x + x, y + up), { bare: true, setsOut, standsOn: { board, x, y: up, speed: 0 } });
    });
  } };
}
