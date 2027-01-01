import { GLASS } from '../../data/glass.ts';
import { takeAway } from '../hanging/ropes.ts';
import type { Glass, World } from '../world.ts';
import { grounded } from './aftermath.ts';

/** Takes unbroken glass that is down on the floor out of the room, where `reached` says so, still rolling or not. What is joined or leans together goes together, but what isn't glass stays. Nothing is paid or counted for it. */
export function takeLying(world: World, reached: (g: Glass) => boolean): Glass[][] {
  const down = grounded(world), glass = (g: Glass) => !GLASS[g.kind].notGlass, lies = (g: Glass) => glass(g) && g.free && !g.going && down.has(g), out: Glass[][] = [];
  const pairs = [...world.touching, ...world.joints.map(j => [j.a.on as Glass, j.b.on as Glass] as const)].filter(all => all.every(g => g.free && glass(g)));
  for (const g of world.glass) {
    if (out.some(all => all.includes(g)) || !lies(g) || !reached(g)) continue;
    const all = [g];
    // It grows while it is walked, until nothing more holds on to any of it.
    for (const one of all) for (const [a, b] of pairs) {
      const other = a === one ? b : b === one ? a : one;
      if (!all.includes(other)) all.push(other);
    }
    if (all.every(lies)) out.push(all);
  }
  for (const g of out.flat()) takeAway(world, g);
  return out;
}
