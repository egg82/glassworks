import { JAM, WHEEL } from '../../data/breaking.ts';
import { DT } from '../../data/motion.ts';
import { endAt, takeAway } from '../hanging/ropes.ts';
import { SHAPES } from '../moving/shape.ts';
import { payFor } from '../paying/heat.ts';
import type { Glass, World } from '../world.ts';
import { hit } from './hit.ts';

/** Glass snatched up into a wheel is bitten by it. */
function wheels(world: World): void {
  for (const r of world.ropes) {
    if (!r.wheels) continue;
    for (const [end, wheel] of [[r.a, r.over[0]], [r.b, r.over.at(-1)]] as const) {
      const g = world.glass.find(q => q === end.on);
      if (!g || !wheel || g.vy >= -WHEEL.speed) continue;
      const [x, y] = endAt(end);
      if (Math.hypot(x - wheel[0], y - wheel[1]) < WHEEL.near) {
        hit(world, g, { speed: -g.vy * WHEEL.bite, x: g.x, y: g.y + SHAPES[g.kind].top, by: 'wheel' });
      }
    }
  }
}

/** Everything on the floor, and everything lying on that. */
function grounded(world: World): Set<Glass> {
  const found = new Set(world.glass.filter(g => g.onFloor));
  for (let before = -1; found.size > before;) {
    before = found.size;
    for (const [a, b] of world.touching) {
      if (found.has(a)) found.add(b);
      else if (found.has(b)) found.add(a);
    }
  }
  return found;
}

/** Glass caught in the air gives way under its own weight, so nothing is ever stuck out of reach. */
function jams(world: World, g: Glass, down: Set<Glass>): void {
  const stuck = g.free && !down.has(g) && Math.hypot(g.vx, g.vy) < JAM.speed;
  g.jammed = stuck ? g.jammed + DT : 0;
  if (g.jammed > JAM.seconds) hit(world, g, { speed: g.toughness, x: g.x, y: g.y + SHAPES[g.kind].foot * 0.8, by: 'jam' });
}

/** What follows from a step: wheels bite, stuck glass gives way, and finished glass flies apart. */
export function aftermath(world: World): void {
  wheels(world);
  const down = grounded(world);
  for (const g of world.glass) {
    g.spared -= DT;
    jams(world, g, down);
  }
  for (const g of world.glass) {
    if (!g.going || (g.going.left -= DT) > 0) continue;
    takeAway(world, g);
    world.run.smashed++;
    world.events.push({ type: 'shattered', glass: g, blow: g.going.blow, chain: payFor(world, g) });
  }
}
