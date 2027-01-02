import { JUMPS } from '../../data/bolt.ts';
import { DT } from '../../data/motion.ts';
import { burns, heldBy, pathOf } from '../hanging/ropes.ts';
import type { Point, Rope, Target, World } from '../world.ts';
import { nearest, ropesOf } from './bolt.ts';

/** A rope that a bolt jumps to, and the place on it. */
export interface Hop { target: Target; at: Point }

/** Where a rope has hung of late, with its swinging taken out, so that the next rope stays the same one while the room sways. */
const steady = (r: Rope): Point[] => r.hung ?? pathOf(r);

/** Keeps that up to date, a step at a time. What is still falling in has hung nowhere yet. */
export function steadyOn(world: World): void {
  if (!world.kit.jumps || world.coming) return;
  const share = DT / JUMPS.steadies;
  for (const r of world.ropes) {
    const now = pathOf(r);
    r.hung = r.hung?.map(([x, y], i) => [x + (now[i]![0] - x) * share, y + (now[i]![1] - y) * share]) ?? now;
  }
}

/** The place on a rope as it hangs now that goes with one on its steady path. */
function placeNow(r: Rope, [x, y]: Point, segment: number): Point {
  const was = steady(r), now = pathOf(r), [ax, ay] = was[segment - 1]!, [bx, by] = was[segment]!, [cx, cy] = now[segment - 1]!, [dx, dy] = now[segment]!;
  const along = Math.hypot(x - ax, y - ay) / (Math.hypot(bx - ax, by - ay) || 1);
  return [cx + (dx - cx) * along, cy + (dy - cy) * along];
}

/** The ropes that still hold something up once these have gone. */
function holding(world: World, gone: readonly Rope[]): Rope[] {
  const left = world.ropes.filter(r => !gone.includes(r)), held = heldBy(world, left);
  return left.filter(r => burns(r) && [r.a.on, r.b.on].some(m => m && held.has(m)));
}

/** Where a bolt aimed at a place jumps from the rope or knot it parts there, in order: each time to the nearest rope that will still hold something up then, as far as one jump reaches. */
export function hopsFrom(world: World, first: Target | null, aim: Point): Hop[] {
  const hops: Hop[] = [], gone = first ? ropesOf(world, first) : [];
  for (let at = first?.rope ? nearest(steady(first.rope), aim).at : aim; gone.length && hops.length < world.kit.jumps;) {
    const all = holding(world, gone).map(rope => ({ rope, ...nearest(steady(rope), at) })), least = Math.min(...all.map(r => r.off));
    // two ropes tied to one place are as near as each other, and then it is always the same one
    const near = all.find(r => r.off <= least + JUMPS.same);
    if (!near || near.off > JUMPS.reach) break;
    gone.push(near.rope);
    hops.push({ target: { knot: null, rope: near.rope }, at: placeNow(near.rope, near.at, near.segment) });
    at = near.at;
  }
  return hops;
}
