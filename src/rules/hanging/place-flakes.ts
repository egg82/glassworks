import { CHINA } from '../../data/china.ts';
import { FLAKES } from '../../data/flakes.ts';
import { BEAM, PLAY } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll, shuffled, type Dice } from '../random.ts';
import type { End, Glass, Peg, World } from '../world.ts';
import { addGlass } from './hang.ts';
import { tie } from './ropes.ts';

/** One wire: where it hangs, where its first flake is, and how many it has. */
interface Wire { x: number; first: number; many: number }

/** How far to each side of its middle a piece reaches, and how far down, as it hangs. */
function sidesOf(g: Glass): { half: number; low: number } {
  const { halfWidth, foot } = SHAPES[g.kind], c = Math.abs(Math.cos(g.a)), s = Math.abs(Math.sin(g.a));
  return { half: halfWidth * c + foot * s, low: foot * c + halfWidth * s };
}

/** Finds places for the wires. Each runs down close beside a piece, and its flakes hang lower than that, so that what falls or swings there brushes them. A peg in the way cuts a wire short. */
function places(dice: Dice, glass: readonly Glass[], pegs: readonly Peg[]): Wire[] {
  const { wires, on, step, beside, under, lowest, fromWall, clear, fromPeg, apart: [most, least, less] } = FLAKES, r = SHAPES.flake.foot, found: Wire[] = [];
  const free = (x: number, to: number) => glass.every(g => { const off = Math.abs(g.x - x) - sidesOf(g).half; return off > 3 && (off > r + clear || g.y + SHAPES[g.kind].reach < to) && !(g.standsOn && Math.abs(g.standsOn.board.x - x) < g.standsOn.board.half * CHINA.swings); });
  // as low as a flake may hang there, above any peg that is in the way
  const floor = (x: number) => Math.min(lowest, ...pegs.filter(p => Math.abs(p.x - x) <= r + p.r + fromPeg).map(p => p.y - p.r - r - fromPeg));
  // far from each other first, so that they don't all hang in one corner
  for (let apart: number = most; apart >= least; apart -= less) for (const off of beside) for (const g of shuffled(dice, glass.filter(g => g.piece !== null && !g.standsOn))) for (const side of shuffled(dice, [-1, 1])) {
    const { half, low } = sidesOf(g), x = g.x + side * (half + off), first = g.y + low + under + r, many = Math.min(Math.round(between(dice, ...on)), Math.floor((floor(x) - first) / step) + 1);
    if (found.length < wires && many >= on[0] && x >= fromWall && x <= PLAY.width - fromWall && found.every(w => Math.abs(w.x - x) >= apart) && free(x, first - r)) found.push({ x, first, many });
  }
  return found;
}

/** Hangs snowflakes in a room that hangs already, one under the other on fine wire. They are nobody's pieces: they pay nothing, and the run doesn't count them. Where there is no place for enough of them, none hang. */
function hangFlakes(world: World): void {
  const { dice } = world, found = places(dice, world.glass, world.pegs), r = SHAPES.flake.foot;
  if (found.length < FLAKES.fewest) return;
  for (const { x, first, many } of found) {
    let above: End = { on: null, x, y: BEAM };
    for (let i = 0; i < many; i++) {
      const flake = Object.assign(addGlass(world, 'flake', x, first + i * FLAKES.step), { piece: null, hue: FLAKES.hue, drag: FLAKES.drag });
      tie(world, above, { on: flake, x: 0, y: -r }).wire = true;
      above = { on: flake, x: 0, y: r };
    }
  }
}

/** Hangs snowflakes if this room is to have them, for certain while they are `owed`. They have dice of their own, so the rest of the room is as it would be without them. */
export function placeFlakes(world: World, seed: number, owed: boolean): void {
  const { dice, kit: { panes } } = world;
  if (panes < FLAKES.after) return;
  world.dice = { state: (seed ^ 0x2c1b3c6d) >>> 0 };
  if (roll(world.dice) < FLAKES.often || owed) hangFlakes(world);
  world.dice = dice;
}
