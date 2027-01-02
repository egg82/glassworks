import { CHINA } from '../../data/china.ts';
import { BEAM } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, type Dice } from '../random.ts';
import type { End } from '../world.ts';
import { addGlass, addRack } from './hang.ts';
import { tie } from './ropes.ts';
import type { Hung } from './set-piece.ts';

/** A board on two ropes with china standing on it. */
export function layPlank(dice: Dice): Hung {
  const { on, between: space, past, thick, tiedIn, weight } = CHINA, y = between(dice, ...CHINA.y);
  const width = on.reduce((t, k) => t + 2 * SHAPES[k].halfWidth + space, 2 * past - space), half = width / 2;
  return { width, noPegs: [0, width], hang(w, left) {
    const board = Object.assign(addRack(w, left + half, y, half, weight), { thick });
    for (const at of [tiedIn - half, half - tiedIn]) tie(w, { on: null, x: board.x + at, y: BEAM }, { on: board, x: at, y: 0 });
    let x = past - half;
    for (const kind of on) {
      const { halfWidth, foot } = SHAPES[kind], up = -thick / 2 - foot;
      x += halfWidth;
      Object.assign(addGlass(w, kind, board.x + x, y + up), { bare: true, standsOn: { board, x, y: up, speed: 0 } });
      x += halfWidth + space;
    }
  } };
}

/** China plates on one rope, each tied under the one before, so that they land in turn. */
export function layStack(dice: Dice): Hung {
  const { many, between: space, foot } = CHINA.stack, r = SHAPES.chinaPlate.foot, low = between(dice, ...foot) - r;
  return { width: 2 * r, noPegs: [0, 2 * r], hang(w, left) {
    let above: End = { on: null, x: left + r, y: BEAM };
    for (let i = many - 1; i >= 0; i--) {
      const plate = addGlass(w, 'chinaPlate', left + r, low - i * (2 * r + space));
      tie(w, above, { on: plate, x: 0, y: -r });
      above = { on: plate, x: 0, y: r };
    }
  } };
}
