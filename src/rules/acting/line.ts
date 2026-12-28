import { BOLT } from '../../data/bolt.ts';
import { burns, pathOf } from '../hanging/ropes.ts';
import { SHAPES } from '../moving/shape.ts';
import { holdsOil } from './lamps.ts';
import type { Point, Target, World } from '../world.ts';

/** A support on a line's way: how far along the line, and which stretch of the rope. */
export interface Met { target: Target; along: number; segment: number }

/** How far along the stretch from `a` in direction `u` it crosses the line from `p` to `q`, or null. */
function crossing(a: Point, [ux, uy]: Point, long: number, p: Point, q: Point): number | null {
  const dx = q[0] - p[0], dy = q[1] - p[1], turn = ux * dy - uy * dx;
  if (!turn) return null;
  const px = p[0] - a[0], py = p[1] - a[1], along = (px * dy - py * dx) / turn, share = (px * uy - py * ux) / turn;
  return along >= 0 && along <= long && share >= 0 && share <= 1 ? along : null;
}

/** How far along the stretch it first comes this near to a place, or null. */
function nearing(a: Point, [ux, uy]: Point, long: number, x: number, y: number, near: number): number | null {
  const px = x - a[0], py = y - a[1], beside = px * ux + py * uy, off = px * px + py * py - beside * beside, room = near ** 2 - off;
  if (room < 0) return null;
  const half = Math.sqrt(room), along = Math.max(0, beside - half);
  return along <= long && beside + half >= 0 ? along : null;
}

/** Every support a straight stretch meets, in order. */
export function meets(world: World, from: Point, u: Point, long: number): Met[] {
  const found: Met[] = [];
  for (const knot of world.knots) {
    const along = nearing(from, u, long, knot.x, knot.y, BOLT.near);
    if (along !== null) found.push({ target: { knot, rope: null }, along, segment: 0 });
  }
  for (const lamp of world.glass.filter(holdsOil)) {
    const along = nearing(from, u, long, lamp.x, lamp.y, SHAPES[lamp.kind].halfWidth);
    if (along !== null) found.push({ target: { knot: null, rope: null, lamp }, along, segment: 0 });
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
