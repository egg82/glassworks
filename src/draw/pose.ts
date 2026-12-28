import type { End, Mass, Point, Rope } from '../rules/world.ts';

/** `size` is 1 when it is left out. */
export interface Pose { x: number; y: number; a: number; size?: number }

/** Where a mass is `part` of the way from the last step to the next. */
export const poseOf = (m: Mass, part: number): Pose =>
  ({ x: m.ox + (m.x - m.ox) * part, y: m.oy + (m.y - m.oy) * part, a: m.oa + (m.a - m.oa) * part });

/** A place in a thing's own frame, as a place in the room. */
export function placeOn(at: Pose, x: number, y: number): Point {
  const k = at.size ?? 1, c = Math.cos(at.a) * k, s = Math.sin(at.a) * k;
  return [at.x + x * c - y * s, at.y + x * s + y * c];
}

export const endOf = (e: End, part: number): Point => (e.on ? placeOn(poseOf(e.on, part), e.x, e.y) : [e.x, e.y]);
export const ropePath = (r: Rope, part: number): Point[] => [endOf(r.a, part), ...r.over, endOf(r.b, part)];
