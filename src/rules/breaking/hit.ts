import { CRACKED_KEEPS, CRACKS_FROM, SPARED, WAYS, WEARS } from '../../data/breaking.ts';
import { GLASS } from '../../data/glass.ts';
import type { Blow, Glass, World } from '../world.ts';

/**
 * The one rule for breaking. At its toughness or above, a piece shatters; from a share of it upward, it cracks; below that,
 * nothing. A kind that stands a number of blows goes by that number instead. Returns whether it gives way.
 */
export function hit(world: World, g: Glass, blow: Blow): boolean {
  const { scale, stands } = GLASS[g.kind], wears = stands !== undefined && WEARS.some(by => by === blow.by);
  if (g.going || (g.spared > 0 && blow.speed <= g.struck) || (!wears && blow.speed < g.toughness * CRACKS_FROM)) return false;
  const stood = (g.stood ?? 0) + 1, goes = stands === undefined ? blow.speed >= g.toughness : wears && stood > stands;
  const force = wears ? stood / (stands + 1) : blow.speed / g.toughness;
  if (wears) g.stood = stood;
  const dx = (blow.x - g.x) / scale, dy = (blow.y - g.y) / scale, c = Math.cos(g.a), s = Math.sin(g.a);
  g.marks.push({ step: world.step, x: dx * c + dy * s, y: dy * c - dx * s, force, shatters: goes });
  g.spared = SPARED;
  g.struck = blow.speed;
  if (!g.cracked && stands === undefined) g.toughness *= CRACKED_KEEPS;
  g.cracked = true;
  if (goes) g.going = { blow, left: WAYS[GLASS[g.kind].class].after };
  world.events.push({ type: goes ? 'going' : 'cracked', glass: g, blow });
  return goes;
}
