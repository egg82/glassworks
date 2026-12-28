import { GLASS } from '../../data/glass.ts';
import { SHAPES } from '../moving/shape.ts';
import type { Glass, World } from '../world.ts';

/** Fire can light it, whether it hangs or falls. */
export const holdsOil = (g: Glass): boolean => !!GLASS[g.kind].oil && !g.burnt && !g.going;

/** How far a place is from the glass of a lamp, about, and 0 on it. */
export function offLamp(g: Glass, x: number, y: number): number {
  const { halfWidth, top, foot } = SHAPES[g.kind], dx = x - g.x, dy = y - g.y;
  return Math.hypot(Math.max(0, Math.abs(dx) - halfWidth), Math.max(0, top - dy, dy - foot));
}

/** The lamps that a circle of fire reaches. */
export const lampsWithin = (world: World, x: number, y: number, reach: number): Glass[] => world.glass.filter(g => holdsOil(g) && offLamp(g, x, y) <= reach);
