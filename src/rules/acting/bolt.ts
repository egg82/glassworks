import { BOLT, JUMPS } from '../../data/bolt.ts';
import { STEPS_PER_SECOND } from '../../data/motion.ts';
import { burns, part, pathOf, undo } from '../hanging/ropes.ts';
import { spend } from '../paying/heat.ts';
import type { Bolt, Glass, Point, Rope, Target, World } from '../world.ts';
import { crosses } from './crosses.ts';
import { canGlow, glassAt } from './hot.ts';
import { hopsFrom, type Hop } from './jump.ts';
import { holdsOil, lampsWithin, offLamp } from './lamps.ts';
import { beyond, goOn, pierce, takesBeyond } from './pierce.ts';

/** The place on a path nearest to another: where, on which stretch, and how far off. */
export function nearest(path: Point[], [x, y]: Point): { at: Point; segment: number; off: number } {
  let best = { at: path[0]!, segment: 1, off: Infinity };
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!, dx = path[i]![0] - ax, dy = path[i]![1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const at: Point = [ax + dx * t, ay + dy * t], off = Math.hypot(x - at[0], y - at[1]);
    if (off < best.off) best = { at, segment: i, off };
  }
  return best;
}

/** What a bolt that is no fireball would take from a place: the lamp it points at, or the nearest knot in range, or with neither, the nearest rope that burns or lamp in range. Where there is none of these it is the glass it points at, if fire makes that hot. */
function aim(world: World, x: number, y: number): Target | null {
  let found: Target | null = null, least: number = world.kit.pierces ? BOLT.nearPiercing : BOLT.near;
  const lamps = world.glass.filter(holdsOil), on = lamps.find(g => !offLamp(g, x, y));
  if (on) return { knot: null, rope: null, lamp: on };
  for (const knot of world.knots) {
    const off = Math.hypot(knot.x - x, knot.y - y);
    if (off <= least) { found = { knot, rope: null }; least = off; }
  }
  if (found) return found;
  for (const rope of world.ropes.filter(burns)) {
    const { off } = nearest(pathOf(rope), [x, y]);
    if (off <= least) { found = { knot: null, rope }; least = off; }
  }
  for (const lamp of lamps) {
    const off = offLamp(lamp, x, y);
    if (off <= least) { found = { knot: null, rope: null, lamp }; least = off; }
  }
  return found ?? glowing(world, x, y)[0] ?? null;
}

/** The glass that fire makes hot at a place, if any. */
function glowing(world: World, x: number, y: number): Target[] {
  const glows = glassAt(world, x, y);
  return glows ? [{ knot: null, rope: null, glows }] : [];
}

/** What a bolt that is no fireball is after, and where it flies to. */
function aimed(world: World, x: number, y: number): { target: Target | null; to: Point } {
  const target = aim(world, x, y);
  return { target, to: target ? placeOf(target, [x, y]) : [x, y] };
}

/** All that a circle of fire takes: the knots first, then the ropes that don't go with them, and then the lamps. */
function within(world: World, x: number, y: number, reach: number): Target[] {
  const knots: Target[] = world.knots.filter(k => Math.hypot(k.x - x, k.y - y) <= reach).map(knot => ({ knot, rope: null }));
  const gone = knots.flatMap(k => ropesOf(world, k)), ropes: Target[] = world.ropes.filter(r => burns(r) && !gone.includes(r) && nearest(pathOf(r), [x, y]).off <= reach).map(rope => ({ knot: null, rope }));
  return [...knots, ...ropes, ...lampsWithin(world, x, y, reach).map(lamp => ({ knot: null, rope: null, lamp }))];
}

/** Adds what the lamps among these take with them, and the lamps that those light. */
function withFlares(world: World, found: Target[]): Target[] {
  const all = [...found], same = (a: Target, b: Target) => a.knot === b.knot && a.rope === b.rope && (a.lamp ?? null) === (b.lamp ?? null) && (a.glows ?? null) === (b.glows ?? null);
  // it grows while it is walked, until no lamp lights another
  for (const { lamp } of all) if (lamp) all.push(...within(world, lamp.x, lamp.y, world.kit.flares).filter(t => !all.some(o => same(o, t))));
  return all;
}

/** Everything a bolt would take from a place, with what any lamp it lights takes. */
export const catches = (world: World, x: number, y: number): Target[] => withFlares(world, reaches(world, x, y));

function reaches(world: World, x: number, y: number): Target[] {
  if (world.kit.fireball) return [...within(world, x, y, world.kit.fireball), ...glowing(world, x, y)];
  const { target, to } = aimed(world, x, y), first = target ? [target] : [];
  return world.kit.pierces ? [...first, ...takesBeyond(world, [...BOLT.from], to, target)] : [...first, ...hopsFrom(world, target, [x, y]).map(h => h.target)];
}

/** Where a bolt fired at a place would jump from, and then to, in order. */
export function jumpsOn(world: World, x: number, y: number): { from: Point; hops: Hop[] } {
  const { target, to } = aimed(world, x, y);
  return { from: to, hops: hopsFrom(world, target, [x, y]) };
}

/** The line on which a piercing bolt goes on, or null where that would take nothing more, and for any other bolt. */
export function goesOn(world: World, x: number, y: number): [Point, Point] | null {
  if (!world.kit.pierces) return null;
  const from: Point = [...BOLT.from], { target, to } = aimed(world, x, y), gone = target ? ropesOf(world, target) : [];
  return takesBeyond(world, from, to, target).some(t => !t.rope || !gone.includes(t.rope)) ? [to, beyond(world, from, to)] : null;
}

/** Every rope a target takes with it. */
export const ropesOf = (world: World, { knot, rope }: Target): Rope[] =>
  knot ? world.ropes.filter(r => r.a.on === knot || r.b.on === knot) : rope ? [rope] : [];

export const stands = (world: World, { knot, rope, lamp, glows }: Target): boolean =>
  glows ? world.glass.includes(glows) && canGlow(world, glows) : lamp ? world.glass.includes(lamp) && holdsOil(lamp) : knot ? world.knots.includes(knot) : world.ropes.includes(rope!);

const placeOf = ({ knot, rope, lamp, glows }: Target, from: Point): Point =>
  glows ? [glows.x, glows.y] : lamp ? [lamp.x, lamp.y] : knot ? [knot.x, knot.y] : nearest(pathOf(rope!), from).at;

/** Fire reaches a target: a knot comes undone, a rope parts on this stretch of it, a lamp flares, and glass begins to glow. */
export function take(world: World, target: Target, segment: number, x: number, y: number): void {
  world.events.push({ type: 'landed', target, x, y });
  if (target.glows) target.glows.hot = true;
  else if (target.lamp) {
    target.lamp.burnt = true;
    burst(world, target.lamp.x, target.lamp.y, world.kit.flares);
  } else if (target.knot) undo(world, target.knot);
  else part(world, target.rope!, segment, x, y);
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
  const { target, to }: ReturnType<typeof aimed> = world.kit.fireball ? { target: null, to: [x, y] } : aimed(world, x, y);
  const [least, most] = BOLT.seconds, share = Math.min(1, Math.hypot(to[0] - BOLT.from[0], to[1] - BOLT.from[1]) / BOLT.far);
  const shortest = Math.ceil(least * STEPS_PER_SECOND), longest = Math.floor(most * STEPS_PER_SECOND);
  const bolt: Bolt = { target, aim: [x, y], to, from: [...BOLT.from], through: false, took: false, steps: Math.round(shortest + (longest - shortest) * share), flown: 0, warmed: [] };
  const hops = hopsFrom(world, target, [x, y]);
  if (hops.length) bolt.hops = hops;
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

/** A fireball goes off here, or a lamp, and takes all in its circle that still stands when its turn comes. */
function burst(world: World, x: number, y: number, reach: number): void {
  const all = within(world, x, y, reach);
  world.events.push({ type: 'burst', x, y, reach });
  for (const target of all) {
    if (!stands(world, target)) continue;
    const { at, segment } = target.rope ? nearest(pathOf(target.rope), [x, y]) : { at: placeOf(target, [x, y]), segment: 0 };
    take(world, target, segment, ...at);
  }
}

/** It jumps on to the next rope of those it chose that still hangs. */
function hopOn(world: World, b: Bolt, hops: Hop[]): void {
  const left = hops.filter(h => stands(world, h.target)), next = left.shift();
  if (next) world.bolts.push({ ...b, target: next.target, aim: next.at, to: next.at, from: b.to, hops: left, steps: Math.round(JUMPS.seconds * STEPS_PER_SECOND), flown: 0 });
}

function land(world: World, b: Bolt): void {
  const { target } = b, [x, y] = b.to;
  if (world.kit.fireball) {
    for (const t of glowing(world, x, y)) take(world, t, 0, x, y);
    return burst(world, x, y, world.kit.fireball);
  }
  if (target && stands(world, target)) {
    b.took = true;
    take(world, target, target.rope ? nearest(pathOf(target.rope), b.aim).segment : 0, x, y);
  }
  if (b.hops?.length) hopOn(world, b, b.hops);
  else if (world.kit.pierces && !b.through) goOn(world, b);
  else if (!b.took) world.events.push({ type: 'missed', bolt: b, x, y });
}

/** Moves every bolt on by one step. It follows its target, and keeps its course if something else frees that first. */
export function fly(world: World): void {
  for (const b of [...world.bolts]) {
    if (b.target && stands(world, b.target)) b.to = placeOf(b.target, b.aim);
    const from = headOf(b);
    b.flown++;
    warm(world, b, from, headOf(b));
    if (b.through) pierce(world, b, from, headOf(b));
    if (b.flown >= b.steps) land(world, b);
  }
  world.bolts = world.bolts.filter(b => b.flown < b.steps);
}
