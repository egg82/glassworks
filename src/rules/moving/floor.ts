import { HOPS, SURFACE } from '../../data/motion.ts';
import { GLASS } from '../../data/glass.ts';
import { SHOCK } from '../../data/hammer.ts';
import { FLOOR, PLAY } from '../../data/room.ts';
import { hit } from '../breaking/hit.ts';
import { between, roll } from '../random.ts';
import type { Glass, World } from '../world.ts';
import { meet, type Contact } from './contacts.ts';
import { SHAPES } from './shape.ts';
import { landDead } from './smash.ts';
import type { Touch } from './touch.ts';

/** Thick glass that lands faster than this is heard and felt. */
export const THUMPS = 240;

type Spot = Touch['at'][number];

function below(body: Glass): Spot[] {
  const out: Spot[] = [];
  for (const o of body.placed) {
    for (const [x, y] of o.round ? [[o.x, o.y + o.r] as const] : o.v) if (y > FLOOR) out.push([x, y, y - FLOOR]);
  }
  return out.sort((p, q) => q[2] - p[2]);
}

/** Thick glass comes down whole and tumbles back up, twice at most. */
function hop(world: World, b: Glass, x: number, y: number): boolean {
  const speed = b.vy, up = HOPS[b.hops];
  if (GLASS[b.kind].class !== 'thick' || !b.free || speed < THUMPS || up === undefined) return false;
  world.events.push({ type: 'land', body: b, speed, x, y });
  if (GLASS[b.kind].smashes) {
    landDead(world, b);
    return true;
  }
  if (hit(world, b, { speed: speed * SURFACE.floor.passes, x, y, by: 'floor' })) {
    b.vy = -speed * 0.12;
    return true;
  }
  const { dice } = world;
  const side = b.x < PLAY.width * 0.15 ? 1 : b.x > PLAY.width * 0.85 ? -1 : roll(dice) < 0.5 ? -1 : 1;
  b.hops++;
  b.vy = -up * Math.min(1, speed / 1100) * between(dice, 0.94, 1.06);
  b.vx = b.vx * 0.35 + side * between(dice, 40, 170);
  b.w = side * between(dice, 1.2, 4.4);
  return true;
}

export function meetFloor(world: World, list: Contact[], b: Glass): void {
  if (b.y + SHAPES[b.kind].reach <= FLOOR) return;
  const spots = below(b), first = spots[0];
  if (!first) return;
  b.onFloor = true;
  if (b.thrown && b.vy > 0) {
    delete b.thrown;
    if (hit(world, b, { speed: b.vy * SHOCK.lands, x: first[0], y: first[1], by: 'floor' })) return;
  }
  if (hop(world, b, first[0], first[1]) || b.going) return;
  const second = spots.find(q => Math.hypot(q[0] - first[0], q[1] - first[1]) > 14);
  meet(world, list, b, null, { n: [0, 1], at: second ? [first, second] : [first] }, 'floor');
}

export function meetWalls(world: World, list: Contact[], b: Glass): void {
  const { reach } = SHAPES[b.kind], left = b.x < reach;
  if (!left && b.x <= PLAY.width - reach) return;
  let most: Spot | null = null;
  for (const o of b.placed) {
    for (const [x, y] of o.round ? [[o.x - o.r, o.y] as const, [o.x + o.r, o.y] as const] : o.v) {
      const depth = left ? -x : x - PLAY.width;
      if (depth > 0 && (!most || depth > most[2])) most = [x, y, depth];
    }
  }
  if (most) meet(world, list, b, null, { n: [left ? -1 : 1, 0], at: [most] }, 'wall');
}
