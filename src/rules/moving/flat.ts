import { FLAT } from '../../data/flat.ts';
import { GLASS } from '../../data/glass.ts';
import { breakFlat, glassNear } from '../breaking/flat.ts';
import { hit } from '../breaking/hit.ts';
import { between } from '../random.ts';
import { placeOn } from '../breaking/plates.ts';
import type { Ball, Glass, Point, World } from '../world.ts';
import { SHAPES } from './shape.ts';
import { isSmashing } from './smash.ts';

/** Whether the iron frame runs into something here: it moves fast itself, and the thing isn't in front of the sheet already. What flies at a frame that hangs still gets in front of it. */
export function frameHits(flat: Glass, b: Glass, [x, y]: Point): boolean {
  const { halfWidth, foot } = SHAPES[flat.kind], [u, v] = placeOn(flat, b.x, b.y);
  return Math.hypot(flat.vx - flat.w * (y - flat.y), flat.vy + flat.w * (x - flat.x)) >= FLAT.passes && (Math.abs(u) > halfWidth || Math.abs(v) > foot);
}

/**
 * Something is in front of flat glass. That has holes, so its outline doesn't say what meets it. Once the thing's middle is over glass
 * that still stands, it strikes with the side that leads. Where the glass gives way it goes on through, and where it stands it comes back.
 * What is slow only passes in front.
 */
export function meetFlat(world: World, flat: Glass, b: Glass | Ball): void {
  const dx = b.vx - flat.vx + flat.w * (b.y - flat.y), dy = b.vy - flat.vy - flat.w * (b.x - flat.x), speed = Math.hypot(dx, dy);
  if (flat.going || speed < FLAT.passes || (b.steel && (b.coming || b.behind)) || glassNear(flat, b.x, b.y)?.off !== 0) return;
  const lead = b.steel ? 0 : SHAPES[b.kind].halfWidth, x = b.x + (dx / speed) * lead, y = b.y + (dy / speed) * lead, at = glassNear(flat, x, y)?.off === 0 ? { x, y } : { x: b.x, y: b.y };
  const through = breakFlat(world, flat, b.steel ? { speed, ...at, by: 'ball' } : { speed, ...at, by: isSmashing(b) ? 'anvil' : 'glass', of: GLASS[b.kind].class });
  if (b.steel && through) {
    b.behind = true;
    b.vx = flat.vx + between(world.dice, -FLAT.drops, FLAT.drops);
    b.vy = -FLAT.up;
    return;
  }
  if (!b.steel && isSmashing(b)) return;
  if (!through && !b.steel) world.events.push({ type: 'knock', speed, ...at, a: b, b: flat });
  const goes = !b.steel && hit(world, b, { speed: (speed * b.gim) / (b.gim + flat.gim), ...at, by: 'glass' }), keeps = through || goes ? FLAT.keeps : -FLAT.back;
  b.vx += dx * (keeps - 1);
  b.vy += dy * (keeps - 1);
}
