import { COMES } from '../../data/coming.ts';
import { GLASS } from '../../data/glass.ts';
import { DT } from '../../data/motion.ts';
import type { End, Glass, Joint, Mass, Point, Rack, Rope, World } from '../world.ts';

/** Where a rope's end is in the room. */
export function endAt(e: End): Point {
  if (!e.on) return [e.x, e.y];
  const c = Math.cos(e.on.a), s = Math.sin(e.on.a);
  return [e.on.x + e.x * c - e.y * s, e.on.y + e.x * s + e.y * c];
}

export const pathOf = (r: Rope): Point[] => [endAt(r.a), ...r.over, endAt(r.b)];

export function lengthOf(path: Point[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return l;
}

/** Whether fire takes it. */
export const burns = (r: Rope): boolean => !r.iron && !r.wire;

/** Hangs a rope between two ends, just long enough for where they are now. */
export function tie(world: World, a: End, b: End, over: Point[] = [], wheels = false): Rope {
  const rope: Rope = { id: world.nextId++, a, b, over, wheels, length: 0, slips: 0 };
  rope.length = lengthOf(pathOf(rope));
  world.ropes.push(rope);
  return rope;
}

function drop(world: World, rope: Rope, segment: number, x: number, y: number, burnt = true): void {
  world.ropes = world.ropes.filter(r => r !== rope);
  world.events.push({ type: 'parted', rope, path: pathOf(rope), segment, x, y, burnt });
}

/** Parts a rope at a place on one stretch of it, burnt or cut, and lets go whatever nothing else holds. */
export function part(world: World, rope: Rope, segment: number, x: number, y: number, burnt = true): void {
  if (!world.ropes.includes(rope)) return;
  drop(world, rope, segment, x, y, burnt);
  slip(world, rope);
  letGo(world);
}

/** The nearest rope that holds up the same piece takes the strain, and slips. */
function slip(world: World, gone: Rope): void {
  const beside = world.ropes.filter(r => r.slips && r.b.on === gone.b.on), off = (r: Rope) => Math.hypot(r.b.x - gone.b.x, r.b.y - gone.b.y);
  const next = beside.sort((p, q) => off(p) - off(q))[0];
  if (!next) return;
  next.length += next.slips;
  next.slips = 0;
}

/** Every rope tied to a piece higher than `top` on it, or lower than `foot`, falls slack. */
export function untie(world: World, g: Glass, top = Infinity, foot = Infinity): void {
  const off = (y: number) => y < top || y > foot;
  for (const r of world.ropes) {
    if (r.a.on === g && off(r.a.y)) drop(world, r, 1, ...endAt(r.a), false);
    else if (r.b.on === g && off(r.b.y)) drop(world, r, r.over.length + 1, ...endAt(r.b), false);
  }
}

/** Takes down every rope, from the top, with what still hangs on them. */
export function strip(world: World): void {
  for (const r of world.ropes) drop(world, r, 1, ...endAt(r.a), false);
  letGo(world);
}

/** Takes a piece out of the room. Its ropes fall slack from where it was. */
export function takeAway(world: World, gone: Glass): void {
  world.glass = world.glass.filter(g => g !== gone);
  world.joints = world.joints.filter(j => j.a.on !== gone && j.b.on !== gone);
  untie(world, gone);
  letGo(world);
}

/** Undoes a knot: every rope that meets there lets go at once. */
export function undo(world: World, knot: Mass): void {
  if (!world.knots.includes(knot)) return;
  loosen(world, knot, true);
  letGo(world);
}

function loosen(world: World, knot: Mass, burnt: boolean): void {
  world.knots = world.knots.filter(k => k !== knot);
  for (const r of world.ropes) {
    if (r.a.on === knot) drop(world, r, 1, knot.x, knot.y, burnt);
    else if (r.b.on === knot) drop(world, r, r.over.length + 1, knot.x, knot.y, burnt);
  }
}

/** Everything joined to a mass, itself included. `without` leaves one joint out. */
export function joinedTo(world: World, from: Mass, without: Joint | null = null): Set<Mass> {
  const found = new Set([from]);
  for (const m of found) for (const j of world.joints) {
    if (j === without) continue;
    if (j.a.on === m) found.add(j.b.on!);
    else if (j.b.on === m) found.add(j.a.on!);
  }
  return found;
}

export const weightOf = (all: Set<Mass>) => [...all].reduce((t, m) => t + 1 / m.im, 0);

/** Glass that is joined never meets itself, and strikes with all its weight. */
function regroup(world: World): void {
  for (const g of world.glass) {
    const all = joinedTo(world, g);
    g.group = Math.min(...[...all].map(m => m.id));
    g.gim = 1 / weightOf(all);
  }
}

/** A mass is held while a chain of these ropes and of joints leads from it to the beam. Each end of a rope or a joint holds the other, and a board what stands on it. */
export function heldBy(world: World, ropes: readonly Rope[]): Set<Mass> {
  const held = new Set<Mass>(world.knots.filter(k => !k.im));
  for (let grew = true; grew;) {
    const before = held.size;
    for (const { a, b } of ropes) {
      if (b.on && (!a.on || held.has(a.on))) held.add(b.on);
      if (a.on && b.on && held.has(b.on)) held.add(a.on);
    }
    for (const { a, b } of world.joints) {
      if (held.has(a.on!)) held.add(b.on!);
      else if (held.has(b.on!)) held.add(a.on!);
    }
    for (const g of world.glass) if (g.standsOn && held.has(g.standsOn.board)) held.add(g);
    grew = held.size > before;
  }
  return held;
}

/** Lets go whatever nothing holds. A knot that nothing holds comes undone, so no loose point is left to drag glass about. */
export function letGo(world: World): void {
  regroup(world);
  const held = heldBy(world, world.ropes);
  for (const g of world.glass) {
    if (!g.free && !held.has(g)) world.events.push({ type: 'freed', glass: g });
    g.free = !held.has(g);
  }
  for (const k of world.knots) if (!held.has(k)) loosen(world, k, false);
  for (const rack of world.racks) if (!held.has(rack)) {
    world.racks = world.racks.filter(r => r !== rack);
    world.events.push({ type: 'rackFell', rack });
    for (const r of world.ropes) if (r.a.on === rack) drop(world, r, 1, ...endAt(r.a), false);
    letGo(world);
  }
}

/** A rope throws nothing back that meets it slower than this. */
const CATCHES = COMES.ends / 2;

interface Pull { on: Mass; ux: number; uy: number; turn: number }
/** A rope that is taut this step, or that runs out. `back` is how fast its ends must near each other, or may still part if it is less than nothing. */
export interface Taut { rope: Rope; length: number; pulls: Pull[]; mass: number; j: number; back: number }

/** It comes from the beam or from a ring, so it runs out as glass falls in. Glass tied under glass falls with it. */
const runsOut = ({ a, b, over }: Rope): boolean => over.length > 0 || !a.on?.im || !b.on?.im;

/** What falls in and is still above where its rope comes from has no rope to hold it yet. */
export function isOut(r: Rope): boolean {
  const path = pathOf(r), fixed = (e: End) => !e.on?.im, n = path.length;
  return ([[r.b, r.a, path[n - 1]!, path[n - 2]!], [r.a, r.b, path[0]!, path[1]!]] as const).some(([e, other, at, from]) => !fixed(e) && (r.over.length > 0 || fixed(other)) && at[1] < from[1]);
}

/** How fast the rope throws back what it catches in this step, if it does. */
function throwsBack(world: World, rope: Rope, pulls: Pull[], slack: number): number {
  const speed = pulls.reduce((v, { on, ux, uy, turn }) => v + on.vx * ux + on.vy * uy + on.w * turn, 0);
  if (speed < CATCHES || speed * DT < slack) return 0;
  if (!GLASS[(rope.b.on as Glass).kind]?.big && !(rope.b.on as Rack).giant) return speed * COMES.back;
  world.events.push({ type: 'strained', x: rope.a.x, y: rope.a.y });
  return speed * COMES.giantBack;
}

export function tautRopes(world: World): Taut[] {
  const out: Taut[] = [];
  for (const rope of world.ropes) {
    const path = pathOf(rope), length = lengthOf(path), n = path.length;
    if (length < rope.length - (world.coming ? COMES.ends * DT : 0.3) || (world.coming && isOut(rope))) continue;
    const pulls: Pull[] = [];
    for (const [e, at, next] of [[rope.a, path[0]!, path[1]!], [rope.b, path[n - 1]!, path[n - 2]!]] as const) {
      if (!e.on) continue;
      const d = Math.hypot(at[0] - next[0], at[1] - next[1]) || 1, ux = (at[0] - next[0]) / d, uy = (at[1] - next[1]) / d;
      pulls.push({ on: e.on, ux, uy, turn: (at[0] - e.on.x) * uy - (at[1] - e.on.y) * ux });
    }
    const give = pulls.reduce((s, p) => s + p.on.im + p.on.ii * p.turn * p.turn, 0);
    out.push({ rope, length, pulls, mass: 1 / give, j: 0, back: (world.coming && length < rope.length && runsOut(rope) && throwsBack(world, rope, pulls, rope.length - length)) || Math.min(0, length - rope.length) / DT });
  }
  return out;
}

/** One pass: no taut rope may get longer, and one that catches something gets shorter. */
export function pullIn(t: Taut): void {
  let v = t.back;
  for (const p of t.pulls) v += p.on.vx * p.ux + p.on.vy * p.uy + p.on.w * p.turn;
  const j = Math.max(0, t.j + v * t.mass), d = j - t.j;
  t.j = j;
  for (const { on, ux, uy, turn } of t.pulls) {
    on.vx -= ux * d * on.im;
    on.vy -= uy * d * on.im;
    on.w -= turn * d * on.ii;
  }
}

/** Whatever it still overstretches after the step is taken back, most of it at once. */
export function takeUp(t: Taut): void {
  const over = lengthOf(pathOf(t.rope)) - t.rope.length;
  if (over <= 0) return;
  const j = Math.min(12, over) * 0.6 * t.mass;
  for (const { on, ux, uy, turn } of t.pulls) {
    on.x -= ux * j * on.im;
    on.y -= uy * j * on.im;
    on.a -= turn * j * on.ii;
  }
}
