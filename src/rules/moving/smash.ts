import { SMASH } from '../../data/anvil.ts';
import { GLASS } from '../../data/glass.ts';
import { HOPS } from '../../data/motion.ts';
import { startShock } from '../acting/shock.ts';
import { hit } from '../breaking/hit.ts';
import { part, pathOf } from '../hanging/ropes.ts';
import type { Glass, World } from '../world.ts';
import { SHAPES } from './shape.ts';

/** It is loose and on its way, and so heavy that no glass stops it. At rest it is only something to fall on. */
export const isSmashing = (g: Glass): boolean => !!GLASS[g.kind].smashes && g.free && Math.hypot(g.vx, g.vy) >= SMASH.from;

/** It goes on through a piece, which breaks however thick it is, and it loses a little of its speed. */
export function smash(world: World, by: Glass, g: Glass, [x, y]: readonly [number, number, ...number[]]): void {
  const speed = Math.max(Math.hypot(by.vx - g.vx, by.vy - g.vy), g.toughness * SMASH.over, g.struck + 1);
  world.touching.push([by, g]);
  if (!hit(world, g, { speed, x, y, by: 'anvil', of: 'thick' })) return;
  by.vx *= SMASH.keeps; by.vy *= SMASH.keeps;
}

/** A plank that its foot goes through is torn from the nearer of its ropes, so that it tips, and what still stands on it slides off. */
export function tearPlanks(world: World, by: Glass): void {
  const { foot } = SHAPES[by.kind];
  for (const board of world.racks.filter(r => r.thick)) {
    const c = Math.cos(board.a), s = Math.sin(board.a), above = (x: number, y: number) => (x - board.x) * s - (y + foot - board.y) * c;
    if (Math.abs((by.x - board.x) * c + (by.y + foot - board.y) * s) > board.half || above(by.ox, by.oy) <= 0 || above(by.x, by.y) > 0) continue;
    const ends = world.ropes.filter(r => r.b.on === board).map(rope => ({ rope, path: pathOf(rope) }));
    const near = ends.sort((p, q) => Math.abs(p.path.at(-1)![0] - by.x) - Math.abs(q.path.at(-1)![0] - by.x))[0];
    if (near) part(world, near.rope, near.path.length - 1, ...near.path.at(-1)!, false);
  }
}

/** It comes down dead, and hardly turns or slides after that. Once the kit lets it, it sends a ring along the floor, as a blow of the hammer does, and what lies near hops. */
export function landDead(world: World, g: Glass): void {
  g.hops = HOPS.length;
  g.vy *= -SMASH.lands.up;
  g.vx *= SMASH.lands.along;
  g.w *= SMASH.lands.along;
  if (world.kit.thuds) startShock(world, g.x, world.kit.thuds, [g.id]);
}
