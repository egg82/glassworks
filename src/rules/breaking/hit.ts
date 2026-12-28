import { CRACKED_KEEPS, CRACKS_FROM, GOES_AFTER, SPARED } from '../../data/breaking.ts';
import { GLASS } from '../../data/glass.ts';
import type { Blow, Glass, World } from '../world.ts';

/**
 * The one rule for breaking. At its toughness or above, a piece shatters; from a share of it upward, it cracks; below that,
 * nothing. Returns whether it gives way.
 */
export function hit(world: World, g: Glass, blow: Blow): boolean {
  if (g.going || (g.spared > 0 && blow.speed <= g.struck) || blow.speed < g.toughness * CRACKS_FROM) return false;
  const goes = blow.speed >= g.toughness, { scale } = GLASS[g.kind];
  const dx = (blow.x - g.x) / scale, dy = (blow.y - g.y) / scale, c = Math.cos(g.a), s = Math.sin(g.a);
  g.marks.push({ step: world.step, x: dx * c + dy * s, y: dy * c - dx * s, force: blow.speed / g.toughness, shatters: goes });
  g.spared = SPARED;
  g.struck = blow.speed;
  if (!g.cracked) g.toughness *= CRACKED_KEEPS;
  g.cracked = true;
  if (goes) g.going = { blow, left: GOES_AFTER[GLASS[g.kind].class] };
  world.events.push({ type: goes ? 'going' : 'cracked', glass: g, blow });
  return goes;
}
