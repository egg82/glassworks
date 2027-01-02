import { BEAM } from '../../data/room.ts';
import { FLASKS } from '../../data/flasks.ts';
import { TOWER } from '../../data/tower.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll, type Dice } from '../random.ts';
import type { Glass, World } from '../world.ts';
import { hangFlasks } from './flask-rack.ts';
import { addGlass, addRack, toBeam } from './hang.ts';
import { tie } from './ropes.ts';
import type { Hung, SetPiece, Slot } from './set-piece.ts';

/** Glasses in rows on a tray, each but the lowest on two others. */
function hangTower(w: World, x: number, half: number): void {
  const { lowest, step, y, weight, thick, tiedIn } = TOWER, { top, foot } = SHAPES.coupe;
  const tray = Object.assign(addRack(w, x, y, half, weight), { thick, giant: true as const, tray: true as const });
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

/** A giant that reaches `half` to each side, with a thin piece on both sides of it. */
function amongThin(dice: Dice, slots: Slot[], half: number, { off, beside, clear }: { off: number; beside: readonly [number, number]; clear: number }, hangIt: (w: World, x: number) => void): Hung {
  const [a, b] = slots as [Slot, Slot], wide = (s: Slot) => SHAPES[s.kind].halfWidth, ys = slots.map(() => between(dice, ...beside));
  const middle = 2 * wide(a) + off + half, width = middle + half + off + 2 * wide(b);
  return { width, noPegs: [middle - half - clear, middle + half + clear], hang(w, left) {
    hangIt(w, left + middle);
    toBeam(w, addGlass(w, a.kind, left + wide(a), ys[0]!));
    toBeam(w, addGlass(w, b.kind, left + width - wide(b), ys[1]!));
  } };
}

/** Giants that take turns with the still and the sheet. Each has a thin piece in its reach on both sides, as the still has. */
export const SHOWPIECES = {
  /** A tower of glasses. Part a rope, and the tray tips and the glasses come down from the top. */
  glasses: {
    big: true, showpiece: 2, slots: [['thin', false], ['thin', false]], bolts: 2,
    lay(dice: Dice, slots: Slot[]): Hung {
      const half = (TOWER.lowest * TOWER.step) / 2 + TOWER.past;
      return amongThin(dice, slots, half, TOWER, (w, x) => hangTower(w, x, half));
    },
  },
  /** A rack of flasks on shelves that are open at one end. Which rope is parted says which shelves empty. */
  flasks: {
    big: true, showpiece: 1, slots: [['thin', false], ['thin', false]], bolts: 2,
    lay(dice: Dice, slots: Slot[]): Hung {
      const open = roll(dice) < 0.5 ? -1 : 1;
      return amongThin(dice, slots, FLASKS.half, FLASKS, (w, x) => hangFlasks(w, x, open));
    },
  },
} satisfies Record<string, SetPiece>;
