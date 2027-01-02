import type { Glass, Rack, World } from '../world.ts';
import { meet, type Contact } from './contacts.ts';
import { convex, place, type Outline } from './outline.ts';
import { SHAPES } from './shape.ts';
import { touch } from './touch.ts';

function boxOf({ x, y, a, half, thick = 0 }: Rack): Outline {
  const t = thick / 2, own = convex([[-half, -t], [half, -t], [half, t], [-half, t]]), box = convex([[0, 0], [0, 0], [0, 0], [0, 0]]);
  place([own], [box], { x, y, a });
  return box;
}

/** Loose glass lands on a tray and rolls off it. */
export function meetTrays(world: World, list: Contact[], g: Glass): void {
  for (const tray of world.racks) {
    if (!tray.tray || Math.hypot(g.x - tray.x, g.y - tray.y) > SHAPES[g.kind].reach + tray.half + (tray.thick ?? 0)) continue;
    const box = boxOf(tray);
    for (const o of g.placed) {
      const t = !g.going && touch(o, box);
      if (t) meet(world, list, g, null, t, 'wall', tray);
    }
  }
}
