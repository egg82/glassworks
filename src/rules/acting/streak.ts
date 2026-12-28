import { STREAK } from '../../data/bolt.ts';
import { ready, spend } from '../paying/heat.ts';
import type { Point, World } from '../world.ts';
import { stands, take } from './bolt.ts';
import { meets } from './line.ts';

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
