import { SETTLES } from '../../data/run.ts';
import { takeAway } from '../hanging/ropes.ts';
import type { Glass, World } from '../world.ts';
import { grounded } from './aftermath.ts';

/** Takes unbroken glass that lies still on the floor out of the room, where `reached` says so. What is joined together goes together. Nothing is paid or counted for it. */
export function takeLying(world: World, reached: (g: Glass) => boolean): Glass[][] {
  const down = grounded(world), lies = (g: Glass) => g.free && !g.going && down.has(g) && Math.hypot(g.vx, g.vy) < SETTLES.below, out: Glass[][] = [];
  for (const g of world.glass) {
    if (out.some(all => all.includes(g)) || !lies(g) || !reached(g)) continue;
    const all = [g];
    // It grows while it is walked, until nothing more is joined to any of it.
    for (const one of all) for (const { a, b } of world.joints) for (const [p, q] of [[a.on, b.on], [b.on, a.on]] as const) if (p === one && !all.includes(q as Glass)) all.push(q as Glass);
    if (all.every(lies)) out.push(all);
  }
  for (const g of out.flat()) takeAway(world, g);
  return out;
}
