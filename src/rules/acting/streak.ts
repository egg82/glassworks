import { BOLT, STREAK } from '../../data/bolt.ts';
import { burns, pathOf } from '../hanging/ropes.ts';
import { ready, spend } from '../paying/heat.ts';
import type { Point, Target, World } from '../world.ts';
import { stands, take } from './bolt.ts';

/** A support on a stroke's way: how far along the stretch, and which stretch of the rope. */
interface Met { target: Target; along: number; segment: number }

/** How far along the stretch from `a` in direction `u` it crosses the line from `p` to `q`, or null. */
function crossing(a: Point, [ux, uy]: Point, long: number, p: Point, q: Point): number | null {
  const dx = q[0] - p[0], dy = q[1] - p[1], turn = ux * dy - uy * dx;
  if (!turn) return null;
  const px = p[0] - a[0], py = p[1] - a[1], along = (px * dy - py * dx) / turn, share = (px * uy - py * ux) / turn;
  return along >= 0 && along <= long && share >= 0 && share <= 1 ? along : null;
}

/** How far along the stretch it first comes near enough to a place to burn a knot there, or null. */
function nearing(a: Point, [ux, uy]: Point, long: number, x: number, y: number): number | null {
  const px = x - a[0], py = y - a[1], beside = px * ux + py * uy, off = px * px + py * py - beside * beside, room = BOLT.near ** 2 - off;
  if (room < 0) return null;
  const half = Math.sqrt(room), along = Math.max(0, beside - half);
  return along <= long && beside + half >= 0 ? along : null;
}

/** Every support a straight stretch meets, in order. */
function meets(world: World, from: Point, u: Point, long: number): Met[] {
  const found: Met[] = [];
  for (const knot of world.knots) {
    const along = nearing(from, u, long, knot.x, knot.y);
    if (along !== null) found.push({ target: { knot, rope: null }, along, segment: 0 });
  }
  for (const rope of world.ropes.filter(burns)) {
    const path = pathOf(rope);
    let first: Met | null = null;
    for (let i = 1; i < path.length; i++) {
      const along = crossing(from, u, long, path[i - 1]!, path[i]!);
      if (along !== null && along < (first?.along ?? Infinity)) first = { target: { knot: null, rope }, along, segment: i };
    }
    if (first) found.push(first);
  }
  return found.sort((a, b) => a.along - b.along);
}

/** A press: the stroke starts here, or smoke comes out if no burner is lit. */
export function begin(world: World, x: number, y: number): void {
  world.stroke = ready(world.heat) ? { at: [x, y], left: null } : null;
  if (!world.stroke) world.events.push({ type: 'puff', x, y });
}

/** Carries the stroke on in a straight line. The first support it meets costs a burner, and from there it only goes so far. */
export function draw(world: World, to: Point): void {
  const { stroke } = world;
  if (!stroke) return;
  const from = stroke.at, long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (!long) return;
  const u: Point = [(to[0] - from[0]) / long, (to[1] - from[1]) / long], place = (along: number): Point => [from[0] + u[0] * along, from[1] + u[1] * along];
  let reach = stroke.left ?? Infinity, paid = stroke.left !== null;
  for (const { target, along, segment } of meets(world, from, u, long)) {
    if (along > reach) break;
    if (!stands(world, target)) continue;
    const [x, y] = place(along);
    if (!paid) {
      if (!spend(world.heat)) {
        world.events.push({ type: 'puff', x, y });
        world.stroke = null;
        return;
      }
      paid = true;
      reach = along + STREAK.carries;
    }
    take(world, target, segment, x, y);
  }
  const went = Math.min(long, reach);
  stroke.at = place(went);
  stroke.left = paid ? reach - went : null;
  if (stroke.left === 0) world.stroke = null;
  world.events.push({ type: 'drawn', from, to: stroke.at });
}
