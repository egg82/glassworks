import { BEAM } from '../../data/room.ts';
import { TOWER } from '../../data/tower.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, type Dice } from '../random.ts';
import type { Glass, World } from '../world.ts';
import { addGlass, addRack, toBeam } from './hang.ts';
import { tie } from './ropes.ts';
import type { Hung, SetPiece, Slot } from './sets.ts';

/** Glasses in rows on a tray, each but the lowest on two others. */
function hangTower(w: World, x: number, half: number): void {
  const { lowest, step, y, weight, thick, tiedIn } = TOWER, { top, foot } = SHAPES.coupe;
  const tray = Object.assign(addRack(w, x, y, half, weight), { thick, tray: true as const });
  for (const at of [tiedIn - half, half - tiedIn]) tie(w, { on: null, x: x + at, y: BEAM }, { on: tray, x: at, y: 0 });
  let under: Glass[] = [];
  for (let row = 0; row < lowest; row++) {
    const many = lowest - row, up = -thick / 2 - foot - row * (foot - top);
    under = Array.from({ length: many }, (_, i) => {
      const at = (i - (many - 1) / 2) * step;
      return Object.assign(addGlass(w, 'coupe', x + at, y + up), { bare: true as const, standsOn: { board: tray, x: at, y: up, speed: 0, row, on: under.slice(i, i + 2) } });
    });
  }
}

/** Giants that are being tried out. Each has a thin piece in its reach on both sides, as the still has. */
export const SHOWPIECES = {
  /** A tower of glasses. Part a rope, and the tray tips and the glasses come down from the top. */
  glasses: {
    big: 'tried', slots: [['thin', false], ['thin', false]], bolts: 2,
    lay(dice: Dice, slots: Slot[]): Hung {
      const { lowest, step, past, off, beside, clear } = TOWER, half = (lowest * step) / 2 + past, [a, b] = slots as [Slot, Slot], wide = (s: Slot) => SHAPES[s.kind].halfWidth;
      const ys = slots.map(() => between(dice, ...beside)), middle = 2 * wide(a) + off + half, width = middle + half + off + 2 * wide(b);
      return { width, noPegs: [middle - half - clear, middle + half + clear], hang(w, left) {
        hangTower(w, left + middle, half);
        toBeam(w, addGlass(w, a.kind, left + wide(a), ys[0]!));
        toBeam(w, addGlass(w, b.kind, left + width - wide(b), ys[1]!));
      } };
    },
  },
} satisfies Record<string, SetPiece>;
