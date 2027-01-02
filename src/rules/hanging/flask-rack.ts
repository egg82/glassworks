import { FLASKS } from '../../data/flasks.ts';
import { BEAM } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import type { World } from '../world.ts';
import { addGlass, addRack } from './hang.ts';
import { tie } from './ropes.ts';

/** A rack with shelves of flasks. The top and the bottom one are open at the end that `open` names, the others at the other end. */
export function hangFlasks(w: World, x: number, open: -1 | 1): void {
  const { shelves, y, half, weight, thick, rail, tiedIn } = FLASKS;
  const board = Object.assign(addRack(w, x, y, half, weight), { thick, giant: true as const, shelves: shelves.map(({ up }, i) => ({ y: -up, open: (i % 2 ? -open : open) as -1 | 1 })) });
  for (const at of [tiedIn - half, half - tiedIn]) tie(w, { on: null, x: x + at, y: BEAM }, { on: board, x: at, y: -rail });
  shelves.forEach(({ up, on }, shelf) => on.forEach((kind, i) => {
    const at = ((i + 0.5) / on.length * 2 - 1) * (half - FLASKS.end.thick), down = -up - thick / 2 - SHAPES[kind].foot;
    Object.assign(addGlass(w, kind, x + at, y + down), { bare: true, standsOn: { board, x: at, y: down, speed: 0, shelf } });
  }));
}
