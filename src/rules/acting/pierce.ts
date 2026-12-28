import { BEAM } from '../../data/room.ts';
import type { Bolt, Point, Target, World } from '../world.ts';
import { stands, take } from './bolt.ts';
import { meets } from './line.ts';

/** Where a piercing bolt that flew from one place to another ends: as far on along its line as it goes, but not out of the room. */
export function beyond({ kit }: World, from: Point, [x, y]: Point): Point {
  const dx = x - from[0], dy = y - from[1], long = Math.hypot(dx, dy);
  if (!long) return [x, y];
  const toWall = dx < 0 ? x / -dx : Infinity, toBeam = dy < 0 ? (y - BEAM) / -dy : Infinity, share = Math.max(0, Math.min(kit.pierces / long, toWall, toBeam));
  return [x + dx * share, y + dy * share];
}

/** Every support between two places on its line, in order. */
export function between(world: World, from: Point, to: Point): ReturnType<typeof meets> {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return long ? meets(world, from, [(to[0] - from[0]) / long, (to[1] - from[1]) / long], long) : [];
}

/** All it takes past its first target. */
export const takesBeyond = (world: World, from: Point, to: Point, first: Target | null): Target[] =>
  between(world, to, beyond(world, from, to)).map(m => m.target).filter(t => !first || t.knot !== first.knot || t.rope !== first.rope || t.lamp !== first.lamp);

/** It goes on along its line, as fast as it came. */
export function goOn(world: World, b: Bolt): void {
  const to = beyond(world, b.from, b.to), far = Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]) || 1;
  const steps = Math.max(1, Math.round((b.steps * Math.hypot(to[0] - b.to[0], to[1] - b.to[1])) / far));
  world.bolts.push({ ...b, target: null, from: b.to, to, through: true, steps, flown: 0 });
}

/** Parts every support between two places on its line. */
export function pierce(world: World, b: Bolt, from: Point, to: Point): void {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  for (const { target, along, segment } of between(world, from, to)) {
    if (!stands(world, target)) continue;
    take(world, target, segment, from[0] + ((to[0] - from[0]) * along) / long, from[1] + ((to[1] - from[1]) * along) / long);
    b.took = true;
  }
}
