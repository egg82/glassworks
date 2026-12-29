import { SHAPES } from '../moving/shape.ts';
import type { Blow, World } from '../world.ts';
import { hit } from './hit.ts';

/** Something goes off. It hits all glass near it, the nearer the harder, each piece on the side that faces it. It frees no rope. */
export function blast(world: World, x: number, y: number, reach: number, hits: number, by: Blow['by']): void {
  world.events.push({ type: 'bang', x, y, reach });
  for (const g of world.glass) {
    const dx = g.x - x, dy = g.y - y, far = Math.hypot(dx, dy) || 1, near = Math.max(0, 1 - (far / reach) ** 2);
    if (near) hit(world, g, { speed: near * hits, x: g.x - (dx / far) * SHAPES[g.kind].halfWidth, y: g.y - (dy / far) * SHAPES[g.kind].halfWidth, by });
  }
}
