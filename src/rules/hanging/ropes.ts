import type { Body, End, Point, Rope, World } from '../world.ts';

/** Where a rope's end is in the room. */
export function endAt(e: End): Point {
  if (!e.body) return [e.x, e.y];
  const c = Math.cos(e.body.a), s = Math.sin(e.body.a);
  return [e.body.x + e.x * c - e.y * s, e.body.y + e.x * s + e.y * c];
}

export const pathOf = (r: Rope): Point[] => [endAt(r.a), ...r.wheels, endAt(r.b)];

export function lengthOf(path: Point[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return l;
}

/** Hangs a rope between two ends, just long enough for where they are now. */
export function tie(world: World, a: End, b: End, wheels: Point[] = []): Rope {
  const rope: Rope = { id: world.nextId++, a, b, wheels, length: 0 };
  rope.length = lengthOf(pathOf(rope));
  world.ropes.push(rope);
  return rope;
}

/** Parts a rope at a place on one stretch of it, and lets go whatever nothing else holds. */
export function part(world: World, rope: Rope, segment: number, x: number, y: number): void {
  if (!world.ropes.includes(rope)) return;
  world.ropes = world.ropes.filter(r => r !== rope);
  world.events.push({ type: 'parted', rope, path: pathOf(rope), segment, x, y });
  letGo(world);
}

/** A body is held while a chain of ropes leads from it up to the beam. Over a wheel, each side holds the other. */
export function letGo(world: World): void {
  const held = new Set<Body>();
  for (let grew = true; grew;) {
    const before = held.size;
    for (const { a, b, wheels } of world.ropes) {
      if (b.body && (!a.body || held.has(a.body))) held.add(b.body);
      if (wheels.length && a.body && b.body && held.has(b.body)) held.add(a.body);
    }
    grew = held.size > before;
  }
  for (const b of world.bodies) b.free = !held.has(b);
}

interface Pull { body: Body; ux: number; uy: number; turn: number }
/** A rope that is taut this step. */
export interface Taut { rope: Rope; length: number; pulls: Pull[]; mass: number; j: number }

export function tautRopes(world: World): Taut[] {
  const out: Taut[] = [];
  for (const rope of world.ropes) {
    const path = pathOf(rope), length = lengthOf(path), n = path.length;
    if (length < rope.length - 0.3) continue;
    const pulls: Pull[] = [];
    for (const [e, at, next] of [[rope.a, path[0]!, path[1]!], [rope.b, path[n - 1]!, path[n - 2]!]] as const) {
      if (!e.body) continue;
      const d = Math.hypot(at[0] - next[0], at[1] - next[1]) || 1, ux = (at[0] - next[0]) / d, uy = (at[1] - next[1]) / d;
      pulls.push({ body: e.body, ux, uy, turn: (at[0] - e.body.x) * uy - (at[1] - e.body.y) * ux });
    }
    const give = pulls.reduce((s, p) => s + p.body.im + p.body.ii * p.turn * p.turn, 0);
    out.push({ rope, length, pulls, mass: 1 / give, j: 0 });
  }
  return out;
}

/** One pass: no taut rope may get longer. */
export function pullIn(t: Taut, dt: number): void {
  let v = Math.min(0, t.length - t.rope.length) / dt;
  for (const p of t.pulls) v += p.body.vx * p.ux + p.body.vy * p.uy + p.body.w * p.turn;
  const j = Math.max(0, t.j + v * t.mass), d = j - t.j;
  t.j = j;
  for (const { body, ux, uy, turn } of t.pulls) {
    body.vx -= ux * d * body.im;
    body.vy -= uy * d * body.im;
    body.w -= turn * d * body.ii;
  }
}

/** Whatever it still overstretches after the step is taken back, most of it at once. */
export function takeUp(t: Taut): void {
  const over = lengthOf(pathOf(t.rope)) - t.rope.length;
  if (over <= 0) return;
  const j = Math.min(12, over) * 0.6 * t.mass;
  for (const { body, ux, uy, turn } of t.pulls) {
    body.x -= ux * j * body.im;
    body.y -= uy * j * body.im;
    body.a -= turn * j * body.ii;
  }
}
