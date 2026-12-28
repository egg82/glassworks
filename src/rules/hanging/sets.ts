import { ROOM, SETS } from '../../data/rooms.ts';
import { BEAM } from '../../data/room.ts';
import { STILL } from '../../data/still.ts';
import { GLASS, type KindName } from '../../data/glass.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll, shuffled, type Dice } from '../random.ts';
import type { World } from '../world.ts';
import { addGlass, addRack, fromRing, neckOf, ring, toBeam, under } from './hang.ts';
import { tie } from './ropes.ts';
import { hangStill } from './still.ts';

/** One piece that a set piece needs: what glass may go there, and whether it can hang low. The room fills in the rest. */
export interface Slot { takes: 'thick' | 'small' | 'thin' | 'any'; mayHangLow: boolean; kind: KindName; low: boolean }

export type SetName = 'chain' | 'knot' | 'counterweight' | 'rack' | 'swing' | 'still';
interface Hung { width: number; hang(w: World, left: number): void }
interface SetPiece { /** How many panes must be set before it turns up in a room. */ after?: number; slots: readonly (readonly [takes: Slot['takes'], mayHangLow: boolean])[]; bolts: number; lay(dice: Dice, slots: Slot[]): Hung }

/** Half the width a piece needs, with its arm if it has one. */
const half = ({ kind }: Slot) => {
  const { arm } = GLASS[kind];
  return Math.max(SHAPES[kind].halfWidth, arm ? Math.abs(arm.at[0]) + Math.abs(Math.sin(arm.turn)) * SHAPES[arm.kind].foot + 8 : 0);
};
/** How far below its middle a piece reaches, with its arm if it has one. */
const lowest = ({ kind }: Slot) => {
  const { arm } = GLASS[kind], { foot } = SHAPES[kind];
  return arm ? Math.max(foot, arm.at[1] + Math.cos(arm.turn) * SHAPES[arm.kind].foot) : foot;
};
/** The highest a piece's foot can be, tied this far below the top of the room. */
const highest = (s: Slot, tieAt: number) => tieAt - SHAPES[s.kind].tie + lowest(s);
const footOf = (dice: Dice, s: Slot, [from, to]: readonly [number, number], tieAt = BEAM + ROOM.shortest) =>
  Math.max(highest(s, tieAt), between(dice, ...(s.low ? ROOM.low : [from, to] as const)));
const put = (w: World, s: Slot, x: number, foot: number) => addGlass(w, s.kind, x, foot - lowest(s));

/** Pieces side by side: how wide they are together, and where the middle of each is from the left. */
function row(slots: Slot[], space: number): { width: number; at: number[] } {
  let x = -space;
  const at = slots.map(s => { x += space + 2 * half(s); return x - half(s); });
  return { width: x, at };
}

export const SET_PIECES: Record<SetName, SetPiece> = {
  /** Three, each tied under the one before. */
  chain: {
    slots: [['any', false], ['small', false], ['small', true]], bolts: 1,
    lay(dice, slots) {
      const wide = Math.max(...slots.map(half)), gaps = slots.slice(1).map(() => between(dice, ...SETS.chain.gap));
      const drops = slots.slice(1).map((s, i) => SHAPES[slots[i]!.kind].foot + gaps[i]! - SHAPES[s.kind].tie), last = slots.at(-1)!;
      const foot = footOf(dice, last, ROOM.feet), top = Math.max(BEAM + ROOM.shortest - SHAPES[slots[0]!.kind].tie, foot - lowest(last) - drops.reduce((a, b) => a + b));
      return { width: 2 * wide, hang(w, left) {
        let above = addGlass(w, slots[0]!.kind, left + wide, top);
        toBeam(w, above);
        slots.slice(1).forEach((s, i) => { above = under(w, above, s.kind, gaps[i]!); });
      } };
    },
  },
  /** Four on ropes that run over hooks on the beam to one iron ring, at four heights. */
  knot: {
    slots: [['any', true], ['any', true], ['any', true], ['any', true]], bolts: 1,
    lay(dice, slots) {
      const { width, at } = row(slots, SETS.knot.between), [from, to] = ROOM.feet, band = (to - from) / slots.length;
      const heights = shuffled(dice, slots.map((_, i): [number, number] => [from + band * i, from + band * (i + 1)])), feet = slots.map((s, i) => footOf(dice, s, heights[i]!, SETS.knot.topsFrom));
      const y = BEAM + between(dice, ...SETS.knot.below);
      return { width, hang(w, left) {
        const knot = ring(w, left + width / 2, y);
        slots.forEach((s, i) => fromRing(w, knot, put(w, s, left + at[i]!, feet[i]!)));
      } };
    },
  },
  /** A small piece balanced over two wheels against a held thick one, which snatches it up when let go. */
  counterweight: {
    slots: [['thick', false], ['small', true]], bolts: 1,
    lay(dice, slots) {
      const c = SETS.counterweight, flip = roll(dice) < 0.5, [heavy, light] = slots as [Slot, Slot], { width, at } = row(flip ? [light, heavy] : slots, c.between);
      const facing = flip ? -1 : 1, [hx, lx] = flip ? [at[1]!, at[0]!] : [at[0]!, at[1]!], feet = [footOf(dice, heavy, c.heavyFeet, BEAM + 50), footOf(dice, light, c.lightFeet, BEAM + 90)] as const;
      return { width, hang(w, left) {
        const h = put(w, heavy, left + hx, feet[0]), l = put(w, light, left + lx, feet[1]), y = BEAM + c.wheelBelow;
        tie(w, neckOf(l), neckOf(h), [[l.x, y], [h.x + facing * 10, y]], true);
        toBeam(w, h, -facing * c.heldAside);
      } };
    },
  },
  /** Four tied under a wooden rack that hangs on two ropes. */
  rack: {
    slots: [['small', true], ['small', true], ['small', true], ['small', true]], bolts: 2,
    lay(dice, slots) {
      const { width, at } = row(slots, SETS.rack.between), y = between(dice, ...SETS.rack.y);
      const feet = slots.map(s => (s.low ? between(dice, ...ROOM.low) : highest(s, y + between(dice, ...SETS.rack.ropes))));
      return { width, hang(w, left) {
        const rack = addRack(w, left + width / 2, y, width / 2 - 8);
        for (const side of [-1, 1]) tie(w, { on: null, x: rack.x + side * (rack.half - 14), y: BEAM }, { on: rack, x: side * (rack.half - 14), y: 0 });
        slots.forEach((s, i) => { const g = put(w, s, left + at[i]!, feet[i]!); tie(w, { on: rack, x: g.x - rack.x, y: 0 }, neckOf(g)); });
      } };
    },
  },
  /** Thick glass held up to one side on a long rope: part the short one and it swings through three neighbours. */
  swing: {
    slots: [['thick', false], ['small', false], ['small', false], ['small', false]], bolts: 2,
    lay(dice, slots) {
      const s = SETS.swing, [heavy, ...others] = slots as [Slot, ...Slot[]], facing = roll(dice) < 0.5 ? -1 : 1, own = half(heavy), last = half(others.at(-1)!);
      const width = own + s.neighbours.at(-1)! + last, foot = between(dice, ...s.heavyFoot), feet = others.map(o => footOf(dice, o, s.feet));
      return { width, hang(w, left) {
        const h = put(w, heavy, facing > 0 ? left + own : left + width - own, foot);
        toBeam(w, h, -facing * s.tiedAside);
        toBeam(w, h, facing * s.anchor);
        others.forEach((o, i) => toBeam(w, put(w, o, h.x + facing * s.neighbours[i]!, feet[i]!)));
      } };
    },
  },
  /** The big one, with a single thin piece in its reach on each side. */
  still: {
    slots: [['thin', false], ['thin', false]], bolts: 5,
    lay(dice, slots) {
      const [a, b] = slots as [Slot, Slot], { off, y } = SETS.still, ys = slots.map(() => between(dice, ...y)), before = 2 * half(a) + off + STILL.left;
      const width = before + STILL.right + off + 2 * half(b);
      return { width, hang(w, left) {
        hangStill(w, left + before);
        toBeam(w, addGlass(w, a.kind, left + half(a), ys[0]!));
        toBeam(w, addGlass(w, b.kind, left + width - half(b), ys[1]!));
      } };
    },
  },
};
