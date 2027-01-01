import { GLASS } from '../../data/glass.ts';
import { JOINT } from '../../data/still.ts';
import { DT } from '../../data/motion.ts';
import type { End, Glass, Joint, Mass, Point, World } from '../world.ts';
import { isComing } from './coming.ts';
import { endAt, joinedTo, letGo, weightOf } from './ropes.ts';

/** A place in the room as a place on a mass. */
export function endOn(on: Mass, x: number, y: number): End {
  const dx = x - on.x, dy = y - on.y, c = Math.cos(on.a), s = Math.sin(on.a);
  return { on, x: dx * c + dy * s, y: dy * c - dx * s };
}

/** Joins two pieces as they are now, at a place in the room. */
export function join(world: World, a: Glass, b: Glass, x: number, y: number): void {
  world.joints.push({ id: world.nextId++, a: endOn(a, x, y), b: endOn(b, x, y), turn: b.a - a.a });
}

/** A joint for one step: where its two ends are from each middle, and what it has pushed so far. */
export interface Held {
  joint: Joint; a: Mass; b: Mass;
  ax: number; ay: number; bx: number; by: number;
  /** The inverse of how easily the two ends are parted, across, both and down; and of how easily they are turned. */
  k: readonly [number, number, number]; turns: number;
  offX: number; offY: number; offTurn: number;
  jx: number; jy: number;
}

export function heldJoints(world: World): Held[] {
  return world.joints.map(joint => {
    const a = joint.a.on!, b = joint.b.on!, p = endAt(joint.a), q = endAt(joint.b);
    const ax = p[0] - a.x, ay = p[1] - a.y, bx = q[0] - b.x, by = q[1] - b.y, m = a.im + b.im;
    const xx = m + a.ii * ay * ay + b.ii * by * by, xy = -a.ii * ax * ay - b.ii * bx * by, yy = m + a.ii * ax * ax + b.ii * bx * bx, d = xx * yy - xy * xy;
    const back = JOINT.takesBack / DT;
    return {
      joint, a, b, ax, ay, bx, by, k: [yy / d, -xy / d, xx / d], turns: 1 / (a.ii + b.ii),
      offX: (q[0] - p[0]) * back, offY: (q[1] - p[1]) * back, offTurn: (b.a - a.a - joint.turn) * back, jx: 0, jy: 0,
    };
  });
}

/** One pass: the two sides may neither part nor turn against each other. */
export function holdOn(h: Held): void {
  const { a, b, ax, ay, bx, by, k } = h, t = (b.w - a.w + h.offTurn) * h.turns;
  a.w += t * a.ii;
  b.w -= t * b.ii;
  const vx = b.vx - b.w * by - a.vx + a.w * ay + h.offX, vy = b.vy + b.w * bx - a.vy - a.w * ax + h.offY;
  const jx = k[0] * vx + k[1] * vy, jy = k[1] * vx + k[2] * vy;
  h.jx += jx; h.jy += jy;
  a.vx += jx * a.im; a.vy += jy * a.im; a.w += (ax * jy - ay * jx) * a.ii;
  b.vx -= jx * b.im; b.vy -= jy * b.im; b.w -= (bx * jy - by * jx) * b.ii;
}

/** The change of speed a joint has just forced on the lighter of its two sides. */
function strain(world: World, { joint, a, b, jx, jy }: Held): number {
  const light = Math.min(weightOf(joinedTo(world, a, joint)), weightOf(joinedTo(world, b, joint)));
  return Math.hypot(jx, jy) / light;
}

export function snap(world: World, joint: Joint): void {
  const [x, y]: Point = endAt(joint.a);
  world.joints = world.joints.filter(j => j !== joint);
  world.events.push({ type: 'snapped', joint, x, y });
}

/** The joint of a piece that is nearest to its last mark. */
function nearestToMark(world: World, g: Glass): Joint | undefined {
  const { scale } = GLASS[g.kind], { x, y } = g.marks.at(-1)!, endOf = (j: Joint) => (j.a.on === g ? j.a : j.b);
  const off = (j: Joint) => Math.hypot(endOf(j).x - x * scale, endOf(j).y - y * scale);
  return world.joints.filter(j => j.a.on === g || j.b.on === g).sort((p, q) => off(p) - off(q))[0];
}

/** The joints that this step's blows take off glass that snaps. A blow that lands on both sides of a joint takes only that one. */
const struck = (world: World): Set<Joint | undefined> =>
  new Set(world.glass.filter(g => GLASS[g.kind].snaps && g.marks.at(-1)?.step === world.step).map(g => nearestToMark(world, g)));

/** Whether no jerk snaps it: only a blow takes glass that snaps apart, and a break runs along an arm of glass that runs on. */
function standsJerks({ a }: Joint): boolean {
  const { arm, runsOn, snaps } = GLASS[(a.on as Glass).kind];
  return !!snaps || (!!arm && !!runsOn);
}

/** Snaps every joint that a blow took or that was strained too hard this step, and lets go whatever nothing else holds. None snaps of glass that is coming in. */
export function snapJoints(world: World, held: Held[]): void {
  const hit = struck(world), jerked = (h: Held) => !standsJerks(h.joint) && strain(world, h) > JOINT.snaps;
  const over = held.filter(h => !isComing(world, h.a) && world.joints.includes(h.joint) && (hit.has(h.joint) || jerked(h)));
  if (!over.length) return;
  for (const h of over) snap(world, h.joint);
  letGo(world);
}
