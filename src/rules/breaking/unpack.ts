import { CRATE } from '../../data/crate.ts';
import { SPARED } from '../../data/breaking.ts';
import { FLOOR } from '../../data/room.ts';
import { takeAway } from '../hanging/ropes.ts';
import { between } from '../random.ts';
import type { Glass, World } from '../world.ts';

/** A crate bursts: its bottles go out to both sides, the further the nearer they stood to its end. Near the floor nothing but the hammer hurts them for a while. */
export function unpack(world: World, crate: Glass): void {
  const { dice } = world, c = Math.cos(crate.a), s = Math.sin(crate.a), out = crate.packed ?? [], low = FLOOR - crate.y < CRATE.low;
  takeAway(world, crate);
  for (const g of out) {
    const { x, y } = g, place = x / (CRATE.half - CRATE.apart), side = Math.sign(place * c) || 1, [least, most] = CRATE.out;
    g.x = g.ox = crate.x + x * c - y * s;
    g.y = g.oy = crate.y + x * s + y * c;
    g.a = g.oa = crate.a;
    g.vx = crate.vx * CRATE.keeps + side * (least + (most - least) * Math.abs(place));
    g.vy = (low ? 0 : crate.vy) - between(dice, ...CRATE.up);
    g.w = side * between(dice, 0.4, 1) * CRATE.turns;
    g.free = true;
    g.spared = low ? CRATE.spared : SPARED;
    g.struck = Infinity;
    world.glass.push(g);
  }
  world.events.push({ type: 'unpacked', crate, out });
}
