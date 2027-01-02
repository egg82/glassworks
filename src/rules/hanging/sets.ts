import { CHINA } from '../../data/china.ts';
import { FIZZ } from '../../data/fizz.ts';
import { ROOM, SETS } from '../../data/rooms.ts';
import { BEAM, HAMMER_LINE } from '../../data/room.ts';
import { STILL } from '../../data/still.ts';
import { GLASS, type KindName } from '../../data/glass.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll, shuffled, type Dice } from '../random.ts';
import type { World } from '../world.ts';
import { addGlass, addRack, fromRing, level, neckOf, ring, toBeam, under } from './hang.ts';
import { endOn } from './joints.ts';
import { layBottleRack } from './bottle-rack.ts';
import { layPlank, layStack } from './plank.ts';
import { tie } from './ropes.ts';
import { SHOWPIECES } from './showpieces.ts';
import { hangStill } from './still.ts';

/** One piece that a set piece needs: what glass may go there and what never does, and whether it can hang low. The room fills in the rest. */
export interface Slot { takes: 'thick' | 'small' | 'thin' | 'any'; mayHangLow: boolean; without: readonly KindName[]; kind: KindName; low: boolean }

export type SetName = 'one' | 'pair' | 'chain' | 'knot' | 'counterweight' | 'rack' | 'swing' | 'still' | 'sheet' | 'garland' | 'racks' | 'clash' | 'mobile' | 'level' | 'ladder' | 'curtain' | 'plank' | 'stack' | 'bottleRack' | 'glasses' | 'flasks';
/** `noPegs` is a stretch, counted from its left, that it swings through. */
export interface Hung { width: number; noPegs?: readonly [number, number]; hang(w: World, left: number): void }
export interface SetPiece {
  /** How many panes must be set before it turns up in a room. */ after?: number;
  /** Glass it has besides what the room deals it. */ rungs?: number;
  /** The most of it in one room, where that is fewer than of other kinds. */ most?: number;
  /** It is a way to hang china, for a kit that has this much of it. */ china?: number;
  /** It is a way to hang corked bottles, for a kit that has this many of them. */ fizz?: number;
  /** Only for rooms with few pieces. */ small?: true;
  /** It is the big one, and a room that has one has only that. */ big?: true;
  /** It is a big one for a kit that has this many kinds of showpiece. The others need glass that is big. */ showpiece?: number;
  /** Glass that never hangs in it. */ without?: readonly KindName[];
  /** It keeps pegs off so long a stretch that, where there are any, it hangs at an end of the row. `only` never shares a room with another like that. */ pegsBesideIt?: true | 'only';
  /** Pieces hang one under the other in it, three at least, for an anvil to go down through. */ tower?: true;
  slots: readonly (readonly [takes: Slot['takes'], mayHangLow: boolean])[]; bolts: number; lay(dice: Dice, slots: Slot[]): Hung
}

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

/** How deep each weight on a slack rope between two level hooks pulls it, as a share of the deepest. */
function sags(at: number[], weights: number[], span: number): number[] {
  const lift = at.reduce((t, x, i) => t + weights[i]! * (span - x), 0) / span;
  const bend = at.map(x => lift * x - at.reduce((t, q, j) => t + weights[j]! * Math.max(0, x - q), 0)), most = Math.max(...bend);
  return bend.map(b => b / most);
}
/** How long a kind is that lies on its side, with the row of arms it has. */
const long = (kind: KindName): number => (GLASS[kind].arm ? GLASS[kind].arm.at[0] + long(GLASS[kind].arm.kind) : 2 * SHAPES[kind].foot);
/** What a kind weighs with its arm, and with whatever arm that has. */
const weighs = (kind: KindName): number => GLASS[kind].weight + (GLASS[kind].arm ? weighs(GLASS[kind].arm.kind) : 0);
const weight = ({ kind }: Slot) => weighs(kind);

/** Each tied under the one before, on one rope from the beam. */
function inLine(dice: Dice, slots: Slot[], gap: readonly [number, number]): Hung {
  const wide = Math.max(...slots.map(half)), gaps = slots.slice(1).map(() => between(dice, ...gap));
  const drops = slots.slice(1).map((s, i) => SHAPES[slots[i]!.kind].foot + gaps[i]! - SHAPES[s.kind].tie), last = slots.at(-1)!;
  const foot = footOf(dice, last, ROOM.feet), top = Math.max(BEAM + ROOM.shortest - SHAPES[slots[0]!.kind].tie, foot - lowest(last) - drops.reduce((a, b) => a + b, 0));
  return { width: 2 * wide, hang(w, left) {
    let above = addGlass(w, slots[0]!.kind, left + wide, top);
    toBeam(w, above);
    slots.slice(1).forEach((s, i) => { above = under(w, above, s.kind, gaps[i]!); });
  } };
}

export const SET_PIECES: Record<SetName, SetPiece> = {
  /** One on a rope. */
  one: { small: true, most: 3, slots: [['any', true]], bolts: 1, lay: (dice, slots) => inLine(dice, slots, SETS.pair.gap) },
  /** Two, one tied under the other: the upper rope drops both, and the lower only one. */
  pair: { small: true, slots: [['any', false], ['small', true]], bolts: 1, lay: (dice, slots) => inLine(dice, slots, SETS.pair.gap) },
  /** Three, each tied under the one before. */
  chain: {
    tower: true, slots: [['any', false], ['small', false], ['small', true]], bolts: 1,
    lay: (dice, slots) => inLine(dice, slots, SETS.chain.gap),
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
    big: true, slots: [['thin', false], ['thin', false]], bolts: 5,
    lay(dice, slots) {
      const [a, b] = slots as [Slot, Slot], { off, y, clear } = SETS.still, ys = slots.map(() => between(dice, ...y)), before = 2 * half(a) + off + STILL.left;
      const width = before + STILL.right + off + 2 * half(b);
      return { width, noPegs: [before - STILL.left - clear, before + STILL.right + clear], hang(w, left) {
        hangStill(w, left + before);
        toBeam(w, addGlass(w, a.kind, left + half(a), ys[0]!));
        toBeam(w, addGlass(w, b.kind, left + width - half(b), ys[1]!));
      } };
    },
  },
  /** The great sheet, with a thick piece on two ropes that swings into it, and a thin one in its reach on the other side. */
  sheet: {
    big: true, slots: [['thick', false], ['thin', false]], bolts: 4,
    lay(dice, slots) {
      const s = SETS.sheet, [heavy, light] = slots as [Slot, Slot], facing = roll(dice) < 0.5 ? -1 : 1, wide = SHAPES.sheet.halfWidth, middle = 2 * half(heavy) + s.off + wide, width = middle + wide + s.off + 2 * half(light);
      const foot = between(dice, ...s.heavyFoot), y = between(dice, ...s.thinY), from = (far: number) => (facing > 0 ? far : width - far), at = from(middle);
      // none under the thick one either, which would meet it on its way to the glass
      return { width, noPegs: [facing > 0 ? 0 : at - wide - s.clear, facing > 0 ? at + wide + s.clear : width], hang(w, left) {
        const sheet = addGlass(w, 'sheet', left + at, s.y), h = put(w, heavy, left + from(half(heavy)), foot);
        for (const side of [-1, 1]) tie(w, { on: null, x: sheet.x + side * wide * s.beam, y: BEAM }, { on: sheet, x: side * wide * s.tied, y: SHAPES.sheet.top });
        toBeam(w, h, -facing * s.tiedAside);
        toBeam(w, h, facing * s.anchor);
        toBeam(w, addGlass(w, light.kind, left + from(width - half(light)), y));
      } };
    },
  },
  ...SHOWPIECES,
  /** Four along one slack rope from hook to hook, and a thin one of its own under one end, for the loose end to come down on. */
  garland: {
    after: 1, most: 1, pegsBesideIt: true, slots: [['small', false], ['small', false], ['small', false], ['small', false], ['thin', false]], bolts: 1,
    lay(dice, slots) {
      const s = SETS.garland, line = slots.slice(0, 4), under = slots[4]!, facing = roll(dice) < 0.5 ? -1 : 1;
      const at = line.map((_, i) => s.end + s.step * i), span = 2 * s.end + s.step * (line.length - 1), depth = sags(at, line.map(weight), span);
      // the rope sags no further than lets every foot clear the hammer
      const low = HAMMER_LINE - ROOM.aboveLine - BEAM, sag = Math.min(between(dice, ...s.sag), ...line.map((p, i) => (low - lowest(p) + SHAPES[p.kind].tie) / depth[i]!));
      const inward = between(dice, ...s.under), foot = footOf(dice, under, s.feet);
      return { width: span, noPegs: [-s.clear, span + s.clear], hang(w, left) {
        const glass = line.map((p, i) => addGlass(w, p.kind, left + at[i]!, BEAM + sag * depth[i]! - SHAPES[p.kind].tie));
        toBeam(w, glass[0]!, -s.end);
        glass.slice(1).forEach((g, i) => tie(w, neckOf(glass[i]!), neckOf(g)));
        toBeam(w, glass.at(-1)!, s.end);
        toBeam(w, put(w, under, left + (facing > 0 ? span - inward : inward), foot));
      } };
    },
  },
  /** Two racks, one under the other: thin glass under the lower one, straight below the upper one's, for that to come down on. */
  racks: {
    after: 4, most: 1, slots: [['small', false], ['small', false], ['small', false], ['thin', false], ['thin', false], ['thin', false]], bolts: 2,
    lay(dice, slots) {
      const s = SETS.racks, widest = Math.max(...slots.map(half)), step = 2 * widest + s.between;
      // No fireball takes both upper ropes, and one aimed at an upper rope misses the lower rack's, which pass outside the upper rack and its glass.
      const rope = Math.max(step, s.apart) / 2, inner = Math.max(step, rope) + s.lip, outer = Math.max(step + Math.max(widest, s.lip) + s.clear, rope + s.apart / 2);
      const y = between(dice, ...s.y), feet = slots.slice(0, 3).map(u => highest(u, y + between(dice, ...s.ropes))), lowerY = Math.max(...feet) + between(dice, ...s.under);
      feet.push(...slots.slice(3).map(g => highest(g, lowerY + between(dice, ...s.ropes))));
      const wide = outer + s.lip / 2;
      return { width: 2 * wide, hang(w, left) {
        const x = left + wide, top = addRack(w, x, y, inner), bottom = addRack(w, x, lowerY, wide);
        for (const side of [-1, 1]) tie(w, { on: null, x: x + side * rope, y: BEAM }, { on: top, x: side * rope, y: 0 });
        for (const side of [-1, 1]) tie(w, { on: null, x: x + side * outer, y: BEAM }, { on: bottom, x: side * outer, y: 0 });
        slots.forEach((u, i) => { const g = put(w, u, x + ((i % 3) - 1) * step, feet[i]!); tie(w, { on: i < 3 ? top : bottom, x: g.x - x, y: 0 }, neckOf(g)); });
      } };
    },
  },
  /** Two thick ones held apart, with thin glass between, on ropes from one ring. Part what holds them, one soon after the other, and they crack as they meet; then the ring drops them to break on the floor. One at a time, they only touch. */
  clash: {
    after: 3, most: 1, pegsBesideIt: true, without: ['paperweight'], slots: [['thick', false], ['thick', false], ['thin', false], ['thin', false]], bolts: 3,
    lay(dice, slots) {
      const s = SETS.clash, [a, b, ...small] = slots as [Slot, Slot, ...Slot[]], y = between(dice, ...s.tieAt), feet = small.map(o => footOf(dice, o, s.feet));
      const reach = (h: Slot) => s.aside + half(h), width = half(a) + reach(a) + reach(b) + half(b), mid = half(a) + reach(a);
      return { width, noPegs: [0, width], hang(w, left) {
        const middle = ring(w, left + mid, BEAM + s.below);
        for (const [h, side] of [[a, -1], [b, 1]] as const) {
          const g = put(w, h, left + mid + side * reach(h), y - SHAPES[h.kind].tie + lowest(h));
          tie(w, { on: middle, x: 0, y: 0 }, neckOf(g));
          toBeam(w, g, side * s.tiedAside);
        }
        small.forEach((o, i) => toBeam(w, put(w, o, left + mid + (i ? 1 : -1) * s.between, feet[i]!)));
      } };
    },
  },
  /** A long tube, level on two ropes, with a small piece at each end for it to swing down into. */
  level: {
    after: 6, most: 1, pegsBesideIt: 'only', slots: [['small', false], ['small', false]], bolts: 2,
    lay(dice, slots) {
      const s = SETS.level, [a, b] = slots as [Slot, Slot], y = between(dice, ...s.y), tube = long('tube'), before = 2 * half(a) + s.off, width = before + tube + s.off + 2 * half(b);
      const feet = slots.map(p => footOf(dice, p, [y + s.below[0], y + s.below[1]]));
      return { width, noPegs: [0, width], hang(w, left) {
        level(w, 'tube', left + before, y, s.tiedIn);
        toBeam(w, put(w, a, left + half(a), feet[0]!));
        toBeam(w, put(w, b, left + width - half(b), feet[1]!));
      } };
    },
  },
  /** Glass rods between two ropes, tied from each to the next. Both ropes are in reach of one fireball, and how high it goes off decides how many fall. */
  ladder: {
    after: 7, most: 1, tower: true, rungs: 3, slots: [], bolts: 2,
    lay(dice) {
      const s = SETS.ladder, wide = SHAPES.rung.foot, low = between(dice, ...s.low), apart = between(dice, ...s.apart), side = wide - s.tiedIn;
      return { width: 2 * wide, noPegs: [0, 2 * wide], hang(w, left) {
        const x = left + wide, rungs = [2, 1, 0].map(up => addGlass(w, 'rung', x, low - up * apart, Math.PI / 2));
        for (const at of [x - side, x + side]) rungs.forEach((g, i) => {
          const above = rungs[i - 1];
          tie(w, above ? endOn(above, at, above.y + SHAPES.rung.halfWidth) : { on: null, x: at, y: BEAM }, endOn(g, at, g.y - SHAPES.rung.halfWidth));
        });
      } };
    },
  },
  /** Five small pieces in a row on ropes close together, for a shot that takes more than one. */
  curtain: {
    after: 9, most: 1, slots: [['small', false], ['small', false], ['small', false], ['small', false], ['small', false]], bolts: 5,
    lay(dice, slots) {
      const s = SETS.curtain, first = Math.round(roll(dice)), feet = slots.map((p, i) => footOf(dice, p, (i + first) % 2 ? s.low : s.high));
      const before = Math.max(...slots.map((p, i) => half(p) - i * s.apart)), after = Math.max(...slots.map((p, i) => half(p) - (slots.length - 1 - i) * s.apart)), width = before + (slots.length - 1) * s.apart + after;
      return { width, hang(w, left) { slots.forEach((p, i) => toBeam(w, put(w, p, left + before + i * s.apart, feet[i]!))); } };
    },
  },
  /** China plates, each tied under the one before. */
  stack: { china: 2, most: 1, rungs: CHINA.stack.many, slots: [], bolts: 1, lay: layStack },
  /** A board on two ropes, with china standing on it. */
  plank: { china: 3, most: 1, rungs: CHINA.on.length, slots: [], bolts: 1, lay: layPlank },
  /** Corked bottles in a wooden rack on two ropes. */
  bottleRack: { fizz: 2, most: 1, rungs: FIZZ.rack.out.length, slots: [], bolts: 2, lay: layBottleRack },
  /** A bar on an iron chain, one thick piece on its short arm and three small ones along its long one. Level until it loses something. */
  mobile: {
    after: 2, most: 1, slots: [['thick', false], ['small', false], ['small', false], ['small', false]], bolts: 1,
    lay(dice, slots) {
      const s = SETS.mobile, facing = roll(dice) < 0.5 ? -1 : 1, [heavy, ...small] = slots as [Slot, ...Slot[]];
      // how far out from the chain each small one hangs, and how far the other way the thick one has to for the bar to lie level
      let out = between(dice, ...s.first);
      const at = small.map((p, i) => (out += i ? half(small[i - 1]!) + half(p) + s.between : 0));
      const moment = small.reduce((t, p, i) => t + weight(p) * at[i]!, s.weight * out / 2), short = moment / (weight(heavy) + s.weight / 2);
      // the chain is long enough that the bar, stood on end, stays under the beam
      const y = BEAM + out + s.clear, foot = between(dice, ...s.heavyFoot), bands = shuffled<readonly [number, number]>(dice, s.ropes);
      const feet = small.map((p, i) => highest(p, y + between(dice, ...bands[i]!)));
      const near = short + half(heavy), far = out + half(small.at(-1)!);
      return { width: near + far, hang(w, left) {
        const x = facing > 0 ? left + near : left + far, middle = facing * (out - short) / 2;
        const bar = addRack(w, x + middle, y, (out + short) / 2 + 8, s.weight);
        tie(w, { on: null, x, y: BEAM }, { on: bar, x: -middle, y: -s.eye }).iron = true;
        [heavy, ...small].forEach((p, i) => {
          const g = put(w, p, x + facing * (i ? at[i - 1]! : -short), i ? feet[i - 1]! : foot);
          tie(w, { on: bar, x: g.x - bar.x, y: 0 }, neckOf(g));
        });
      } };
    },
  },
};
