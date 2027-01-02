import { GLASS } from '../../data/glass.ts';
import { isComing } from '../hanging/coming.ts';
import type { Glass, World } from '../world.ts';
import { offLamp } from './lamps.ts';

/** Fire can make it glow. What fire or a hit does something else to already never glows. */
export const canGlow = (world: World, g: Glass): boolean => {
  const { flat, notGlass, corked, goesOff, crate } = GLASS[g.kind];
  return !!world.kit.hot && !g.hot && !g.going && !flat && !notGlass && !corked && !goesOff && !crate && !isComing(world, g);
};

/** The glass at a place that fire aimed there makes hot: the one whose middle is nearest. */
export const glassAt = (world: World, x: number, y: number): Glass | null =>
  world.kit.hot ? world.glass.filter(g => canGlow(world, g) && !offLamp(g, x, y)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] ?? null : null;
