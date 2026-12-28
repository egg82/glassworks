import { BOLT } from '../../data/bolt.ts';
import { STEPS_PER_SECOND } from '../../data/motion.ts';
import { burns, part, pathOf, undo } from '../hanging/ropes.ts';
import { spend } from '../paying/heat.ts';
import type { Bolt, Glass, Point, Rope, Target, World } from '../world.ts';
import { crosses } from './crosses.ts';
import { meets } from './line.ts';

/** The place on a path nearest to another: where, on which stretch, and how far off. */
function nearest(path: Point[], [x, y]: Point): { at: Point; segment: number; off: number } {
  let best = { at: path[0]!, segment: 1, off: Infinity };
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!, dx = path[i]![0] - ax, dy = path[i]![1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const at: Point = [ax + dx * t, ay + dy * t], off = Math.hypot(x - at[0], y - at[1]);
    if (off < best.off) best = { at, segment: i, off };
  }
  return best;
}

/** The support a plain bolt would take from a place: the nearest knot in range, or with none, the nearest rope in range that burns. */
function aim(world: World, x: number, y: number): Target | null {
  let found: Target | null = null, least: number = BOLT.near;
  for (const knot of world.knots) {
    const off = Math.hypot(knot.x - x, knot.y - y);
    if (off <= least) { found = { knot, rope: null }; least = off; }
  }
  if (found) return found;
  for (const rope of world.ropes.filter(burns)) {
    const { off } = nearest(pathOf(rope), [x, y]);
    if (off <= least) { found = { knot: null, rope }; least = off; }
  }
  return found;
}

/** Every support in a fireball's circle: the knots first, and then the ropes that don't go with them. */
function within(world: World, x: number, y: number): Target[] {
  const reach = world.kit.fireball, knots: Target[] = world.knots.filter(k => Math.hypot(k.x - x, k.y - y) <= reach).map(knot => ({ knot, rope: null }));
  const gone = knots.flatMap(k => ropesOf(world, k)), ropes: Target[] = world.ropes.filter(r => burns(r) && !gone.includes(r) && nearest(pathOf(r), [x, y]).off <= reach).map(rope => ({ knot: null, rope }));
  return [...knots, ...ropes];
}

/** Everything a bolt would take from a place. */
export function catches(world: World, x: number, y: number): Target[] {
  if (world.kit.fireball) return within(world, x, y);
  const target = aim(world, x, y);
  return target ? [target] : [];
}

/** Every rope a target takes with it. */
export const ropesOf = (world: World, { knot, rope }: Target): Rope[] =>
  knot ? world.ropes.filter(r => r.a.on === knot || r.b.on === knot) : [rope];

export const stands = (world: World, { knot, rope }: Target): boolean =>
  knot ? world.knots.includes(knot) : world.ropes.includes(rope);

const placeOf = ({ knot, rope }: Target, from: Point): Point =>
  knot ? [knot.x, knot.y] : nearest(pathOf(rope), from).at;

/** Fire reaches a target: a knot comes undone, and a rope parts on this stretch of it. */
export function take(world: World, target: Target, segment: number, x: number, y: number): void {
  world.events.push({ type: 'landed', target, x, y });
  if (target.knot) undo(world, target.knot);
  else part(world, target.rope, segment, x, y);
}

/** Where a bolt's head is after `flown` steps. It flies straight to where it is heading. */
export function headOf(b: Bolt, flown = b.flown): Point {
  const [x, y] = b.from, share = Math.max(0, Math.min(1, flown / b.steps));
  return [x + (b.to[0] - x) * share, y + (b.to[1] - y) * share];
}

/** A press: a bolt leaves the furnace for whatever it would take here, or smoke comes out if no burner is lit. */
export function fire(world: World, x: number, y: number): void {
  if (!spend(world.heat)) {
    world.events.push({ type: 'puff', x, y });
    return;
  }
  // a fireball goes where it was aimed, so it can be put between two ropes
  const target = world.kit.fireball ? null : aim(world, x, y), to: Point = target ? placeOf(target, [x, y]) : [x, y];
  const [least, most] = BOLT.seconds, share = Math.min(1, Math.hypot(to[0] - BOLT.from[0], to[1] - BOLT.from[1]) / BOLT.far);
  const shortest = Math.ceil(least * STEPS_PER_SECOND), longest = Math.floor(most * STEPS_PER_SECOND);
  const bolt: Bolt = { target, aim: [x, y], to, from: [...BOLT.from], through: false, steps: Math.round(shortest + (longest - shortest) * share), flown: 0, warmed: [] };
  world.bolts.push(bolt);
  world.events.push({ type: 'fired', bolt });
}

/** Reports each piece of glass the bolt passes, once. */
function warm(world: World, b: Bolt, from: Point, to: Point): void {
  const passed = (g: Glass) => !b.warmed.includes(g.id) && g.placed.some(o => crosses(o, from, to));
  for (const glass of world.glass.filter(passed)) {
    b.warmed.push(glass.id);
    world.events.push({ type: 'warmed', glass });
  }
}

/** A fireball goes off here, and parts every support in its circle that still stands when its turn comes. */
function burst(world: World, x: number, y: number): void {
  const all = within(world, x, y);
  world.events.push({ type: 'burst', x, y, reach: world.kit.fireball });
  for (const target of all) {
    if (!stands(world, target)) continue;
    const { at, segment } = target.rope ? nearest(pathOf(target.rope), [x, y]) : { at: placeOf(target, [x, y]), segment: 0 };
    take(world, target, segment, ...at);
  }
}

/** It goes on along its line, as fast as it came. */
function goOn(world: World, b: Bolt): void {
  const { pierces } = world.kit, [x, y] = b.to, dx = x - b.from[0], dy = y - b.from[1], long = Math.hypot(dx, dy) || 1;
  const steps = Math.max(1, Math.round((b.steps * pierces) / long));
  world.bolts.push({ ...b, target: null, from: [x, y], to: [x + (dx * pierces) / long, y + (dy * pierces) / long], through: true, steps, flown: 0 });
}

/** Parts every support between two places on its line. */
function pierce(world: World, from: Point, to: Point): void {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, u: Point = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  for (const { target, along, segment } of meets(world, from, u, long)) if (stands(world, target)) take(world, target, segment, from[0] + u[0] * along, from[1] + u[1] * along);
}

function land(world: World, b: Bolt): void {
  if (b.through) return;
  const { target } = b, [x, y] = b.to;
  if (world.kit.pierces) goOn(world, b);
  if (world.kit.fireball) return burst(world, x, y);
  if (!target || !stands(world, target)) {
    world.events.push({ type: 'missed', bolt: b, x, y });
    return;
  }
  take(world, target, target.rope ? nearest(pathOf(target.rope), b.aim).segment : 0, x, y);
}

/** Moves every bolt on by one step. It follows its target, and keeps its course if something else frees that first. */
export function fly(world: World): void {
  for (const b of [...world.bolts]) {
    if (b.target && stands(world, b.target)) b.to = placeOf(b.target, b.aim);
    const from = headOf(b);
    b.flown++;
    warm(world, b, from, headOf(b));
    if (b.through) pierce(world, from, headOf(b));
    if (b.flown >= b.steps) land(world, b);
  }
  world.bolts = world.bolts.filter(b => b.flown < b.steps);
}
