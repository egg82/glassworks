import { SMASH } from '../../data/anvil.ts';
import { GLASS } from '../../data/glass.ts';
import { HOPS } from '../../data/motion.ts';
import { startShock } from '../acting/shock.ts';
import { hit } from '../breaking/hit.ts';
import type { Glass, World } from '../world.ts';

/** It is loose and on its way, and so heavy that no glass stops it. At rest it is only something to fall on. */
export const isSmashing = (g: Glass): boolean => !!GLASS[g.kind].smashes && g.free && Math.hypot(g.vx, g.vy) >= SMASH.from;

/** It goes on through a piece, which breaks however thick it is, and it loses a little of its speed. */
export function smash(world: World, by: Glass, g: Glass, [x, y]: readonly [number, number, ...number[]]): void {
  const speed = Math.max(Math.hypot(by.vx - g.vx, by.vy - g.vy), g.toughness * SMASH.over, g.struck + 1);
  world.touching.push([by, g]);
  if (!hit(world, g, { speed, x, y, by: 'anvil', of: 'thick' })) return;
  by.vx *= SMASH.keeps; by.vy *= SMASH.keeps;
}

/** It comes down dead, and hardly turns or slides after that. Once the kit lets it, it sends a ring along the floor, as a blow of the hammer does, and what lies near hops. */
export function landDead(world: World, g: Glass): void {
  g.hops = HOPS.length;
  g.vy *= -SMASH.lands.up;
  g.vx *= SMASH.lands.along;
  g.w *= SMASH.lands.along;
  if (world.kit.thuds) startShock(world, g.x, world.kit.thuds, [g.id]);
}
