import { ANVIL } from '../../data/anvil.ts';
import { CLEAR_GLASS } from '../../data/colours.ts';
import { BEAM, PLAY } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import { shuffled, type Dice } from '../random.ts';
import type { Glass, Point, World } from '../world.ts';
import { addGlass, toBeam } from './hang.ts';
import { pathOf } from './ropes.ts';

const { halfWidth: HALF, foot: FOOT, tie: TIE, reach: REACH } = SHAPES.anvil;

/** Places along a rope, close enough together that none gets past the anvil. */
const along = (path: Point[]): Point[] => path.slice(1).flatMap((to, i) => {
  const from = path[i]!, many = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 12) || 1;
  return Array.from({ length: many + 1 }, (_, k): Point => [from[0] + ((to[0] - from[0]) * k) / many, from[1] + ((to[1] - from[1]) * k) / many]);
});

interface Sides { g: Glass; wide: number; high: number }
/** How far to each side and up and down a piece reaches, as it hangs. */
function sidesOf(g: Glass): Sides {
  const { halfWidth, foot, top } = SHAPES[g.kind], c = Math.abs(Math.cos(g.a)), s = Math.abs(Math.sin(g.a)), tall = Math.max(foot, -top);
  return { g, wide: halfWidth * c + tall * s, high: tall * c + halfWidth * s };
}

/** Nothing hangs where the anvil would, and no rope runs behind more than its ends. */
function isFree(world: World, glass: readonly Sides[], ropes: Point[], x: number, y: number): boolean {
  const { beside, offGlass, offPeg, fromWall } = ANVIL;
  return x >= HALF + fromWall && x <= PLAY.width - HALF - fromWall
    && glass.every(({ g, wide, high }) => Math.abs(g.x - x) > wide + HALF + offGlass || Math.abs(g.y - y) > high + FOOT + offGlass)
    && world.racks.every(r => Math.abs(r.x - x) > r.half + HALF + offGlass || Math.abs(r.y - y) > FOOT + offGlass)
    && world.pegs.every(p => Math.hypot(p.x - x, p.y - y) > p.r + REACH + offPeg)
    && ropes.every(([px, py]) => Math.abs(px - x) > HALF + Math.min(...beside) - 1 || py < y + TIE || py > y + FOOT);
}

/** The pieces that are tied to each and hang lower. */
const tiedUnder = ({ glass, ropes }: World): Map<Glass, Glass[]> => new Map(glass.map(g => [g, glass.filter(q => q.y > g.y && ropes.some(r => (r.a.on === g && r.b.on === q) || (r.a.on === q && r.b.on === g)))]));

/** How many of these pieces hang one under the other, from this one down. */
const rowFrom = (tied: ReadonlyMap<Glass, Glass[]>, on: readonly Glass[], g: Glass): number => 1 + Math.max(0, ...tied.get(g)!.filter(q => on.includes(q)).map(q => rowFrom(tied, on, q)));

/** Somewhere to hang an anvil: the pieces that it would fall on, and how many of them hang one under the other. */
interface Place { x: number; y: number; on: Glass[]; row: number }

/** The best place: over the longest row of pieces one under the other, if that is a row at all, and then over the most glass, but for what is `taken`. Or the first that is over a row of `enough`. */
function bestPlace(world: World, own: Dice, hung: readonly Glass[], taken: ReadonlySet<Glass>, enough = Infinity): Place | null {
  const ropes = world.ropes.flatMap(r => along(pathOf(r))), glass = world.glass.map(sidesOf), pieces = glass.filter(({ g }) => g.piece !== null && !taken.has(g)), tied = tiedUnder(world);
  const worth = ({ row, on }: Place) => (row >= ANVIL.row ? row * world.glass.length : 0) + on.length;
  let best: Place | null = null;
  for (const rope of ANVIL.ropes) for (const px of shuffled(own, [...new Set(ropes.filter(p => p[1] < BEAM + rope - TIE + FOOT).map(p => p[0]))])) for (const side of shuffled(own, [-1, 1])) for (const off of ANVIL.beside) {
    const x = px + side * (HALF + off), y = BEAM + rope - TIE, on = pieces.filter(({ g, wide }) => g.y > y && Math.abs(g.x - x) < wide + HALF - ANVIL.over).map(({ g }) => g);
    const at = { x, y, on, row: Math.max(0, ...on.map(g => rowFrom(tied, on, g))) };
    if (worth(at) > (best ? worth(best) : 0) && hung.every(g => Math.abs(g.x - x) > 2 * HALF) && isFree(world, glass, ropes, x, y)) best = at;
    if (best && best.row >= enough) return best;
  }
  return best;
}

const ownDice = (seed: number): Dice => ({ state: (seed ^ 0x6a09e667) >>> 0 });

/** Whether an anvil has a place as things hang now, over a `tower` if it must be one. */
export function hasPlace(world: World, seed: number, tower: boolean): boolean {
  const enough = tower ? ANVIL.row : 1;
  return (bestPlace(world, ownDice(seed), [], new Set(), enough)?.row ?? 0) >= enough;
}

/** Hangs the room's anvils once all else hangs, each beside a rope, and never two over the same glass. They have dice of their own. They are nobody's pieces, and have no colour. */
export function placeAnvils(world: World, seed: number, many: number): void {
  const { dice } = world, own = ownDice(seed), taken = new Set<Glass>(), hung: Glass[] = [];
  for (let i = 0; i < many; i++) {
    const best = bestPlace(world, own, hung, taken);
    if (!best) break;
    world.dice = own;
    const anvil = Object.assign(addGlass(world, 'anvil', best.x, best.y), { piece: null, hue: CLEAR_GLASS });
    toBeam(world, anvil);
    world.dice = dice;
    hung.push(anvil);
    for (const g of best.on) taken.add(g);
  }
}
