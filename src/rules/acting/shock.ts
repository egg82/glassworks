import { GLASS } from '../../data/glass.ts';
import { SHOCK } from '../../data/hammer.ts';
import { DT, STEPS_PER_SECOND } from '../../data/motion.ts';
import { BANG } from '../../data/pegs.ts';
import { FLOOR } from '../../data/room.ts';
import { hit } from '../breaking/hit.ts';
import { SHAPES } from '../moving/shape.ts';
import { between } from '../random.ts';
import type { Glass, Shock, World } from '../world.ts';

/** A blow on the floor, or near it, sends a ring along it, unless the last one has only just gone. The glass that the hammer itself `struck` doesn't feel it. */
export function sendShock(world: World, x: number, y: number, reach: number, struck: number[]): void {
  if (y <= FLOOR - SHOCK.near || world.step < (world.shockAfter ?? 0)) return;
  world.shockAfter = world.step + SHOCK.apart * STEPS_PER_SECOND;
  startShock(world, x, reach, struck);
}

/** Sends a ring along the floor from here, which the glass with these ids doesn't feel. */
export function startShock(world: World, x: number, reach: number, met: number[]): void { (world.shocks ??= []).push({ x, far: 0, reach, met }); }

/** How much of the ring a piece feels: 1 where the blow fell, 0 at the end of its reach. */
const nearness = (g: Glass, x: number, reach: number): number => Math.max(0, 1 - ((Math.hypot(g.x - x, g.y - FLOOR) || 1) / reach) ** 2);

/** It hits a piece on the side that faces the blow. */
function hitFrom(world: World, g: Glass, x: number, speed: number): boolean {
  const dx = g.x - x, dy = g.y - FLOOR, far = Math.hypot(dx, dy) || 1, { halfWidth } = SHAPES[g.kind];
  return hit(world, g, { speed, x: g.x - (dx / far) * halfWidth, y: g.y - (dy / far) * halfWidth, by: 'shock' });
}

/** The ring gets to a piece: it hits it as a peg's bang would from there, and throws it up. The landing does the rest. */
function meetShock(world: World, ring: Shock, g: Glass): void {
  ring.met.push(g.id);
  const near = nearness(g, ring.x, ring.reach), side = Math.sign(g.x - ring.x) || 1;
  if (!near || hitFrom(world, g, ring.x, near * BANG.hits)) return;
  const lift = Math.min(1, (1 - Math.abs(g.x - ring.x) / ring.reach) / (1 - SHOCK.even));
  g.vy = Math.min(g.vy, -SHOCK.lifts[GLASS[g.kind].class] * lift);
  g.thrown = true;
  g.vx += side * SHOCK.along * near;
  g.w += side * between(world.dice, 0.4, 1) * SHOCK.turns * near;
}

/** Runs every ring on by one step, to whatever lies on the floor or is just above it. */
export function runShocks(world: World): void {
  if (!world.shocks?.length) return;
  for (const ring of world.shocks) {
    ring.far += SHOCK.runs * DT;
    for (const g of world.glass) {
      if (!g.free || g.going || GLASS[g.kind].smashes || g.y < FLOOR - SHOCK.near || ring.met.includes(g.id)) continue;
      if (Math.abs(g.x - ring.x) - SHAPES[g.kind].halfWidth <= ring.far) meetShock(world, ring, g);
    }
  }
  world.shocks = world.shocks.filter(r => r.far < r.reach);
}
