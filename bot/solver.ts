import { GLASS } from '../src/data/glass.ts';
import { STEPS_PER_SECOND } from '../src/data/motion.ts';
import { stands, take } from '../src/rules/acting/bolt.ts';
import { burns, pathOf } from '../src/rules/hanging/ropes.ts';
import { moving } from '../src/rules/run.ts';
import { step } from '../src/rules/step.ts';
import type { Glass, Target, World } from '../src/rules/world.ts';

/** What a room is worth as a puzzle, to a player who always takes the best shot. The big one and its own bolts are left out, save in `bolts`. */
export interface Solved {
  /** For each bolt that wasn't for the big one: how many pieces it brought down or smashed, and what a shot at random would have. */
  shots: { best: number; random: number }[];
  /** Bolts to clear the room, and pieces still whole or cracked at the end. */
  bolts: number; left: number;
}

const WATCHES = 1.6, SETTLES = 8;

const targets = (world: World): Target[] => [...world.knots.map((knot): Target => ({ knot, rope: null })), ...world.ropes.filter(burns).map((rope): Target => ({ knot: null, rope }))];
const isBig = (g: Glass) => !!GLASS[g.kind].big;
const holdsBig = ({ rope }: Target) => !!rope && 'kind' in (rope.b.on ?? {}) && isBig(rope.b.on as Glass);
const hanging = (world: World) => new Set(world.glass.filter(g => g.piece !== null && !isBig(g) && !g.free).map(g => g.piece));

function shoot(world: World, target: Target): void {
  const path = target.rope && pathOf(target.rope), [x, y] = path ? path[1]! : [target.knot!.x, target.knot!.y];
  if (stands(world, target)) take(world, target, 1, x, y);
}

function wait(world: World, seconds: number, untilQuiet = false): void {
  for (let i = 0; i < seconds * STEPS_PER_SECOND && !(untilQuiet && i > STEPS_PER_SECOND && !moving(world)); i++) step(world);
  world.events = [];
}

/** How many hanging pieces a shot brings down, tried in a copy of the room. */
function worth(world: World, index: number): number {
  const copy = structuredClone(world), before = hanging(copy).size;
  shoot(copy, targets(copy)[index]!);
  wait(copy, WATCHES);
  return before - hanging(copy).size;
}

export function solve(world: World): Solved {
  const out: Solved = { shots: [], bolts: 0, left: 0 };
  for (;;) {
    const all = targets(world), mine = all.flatMap((t, i) => (holdsBig(t) ? [] : [i]));
    if (!mine.length) break;
    const each = mine.map(i => worth(world, i)), best = Math.max(...each);
    out.shots.push({ best, random: each.reduce((a, b) => a + b) / each.length });
    shoot(world, all[mine[each.indexOf(best)]!]!);
    wait(world, 4, true);
  }
  out.bolts = out.shots.length;
  for (let t = targets(world)[0]; t; t = targets(world)[0]) { shoot(world, t); out.bolts++; wait(world, 1.5); }
  wait(world, SETTLES, true);
  out.left = new Set(world.glass.filter(g => g.piece !== null).map(g => g.piece)).size - Number(world.glass.some(g => ['belly', 'crown', 'brow', 'hip', 'keel', 'cheek'].includes(g.kind)));
  return out;
}
