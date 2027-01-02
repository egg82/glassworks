import { BREAKS_JOINED, CRACKED_KEEPS, CRACKS_FROM, SPARED, WAYS, WEARS, WEARS_IF_HARD } from '../../data/breaking.ts';
import { GLASS } from '../../data/glass.ts';
import { HOT } from '../../data/hot.ts';
import { isComing } from '../hanging/coming.ts';
import type { Blow, Glass, World } from '../world.ts';
import { breakFlat } from './flat.ts';

/**
 * The one rule for breaking. At its toughness or above, a piece shatters; from a share of it upward, it cracks; below that,
 * nothing. Nothing does either to what isn't glass. A kind that stands a number of blows goes by that number instead, and flat glass breaks only where it is hit. Glass that snaps shatters only on the floor, on spikes or under the hammer while it is joined to more:
 * from any other blow the mark says where it was hit, and the step snaps the joint nearest to it. Hot glass that is loose shatters from any hard landing. While the glass is coming in nothing harms it. A corked bottle goes off in place of cracking, and nothing harms it until that is over. A crate never cracks. Returns whether it gives way.
 */
export function hit(world: World, g: Glass, blow: Blow): boolean {
  if (isComing(world, g)) return false;
  if (GLASS[g.kind].flat) return breakFlat(world, g, blow) && !!g.going;
  const { scale, stands, snaps, goesOff, notGlass, corked, crate } = GLASS[g.kind], bursts = !!g.hot && g.free && blow.speed >= HOT.lands, hard = bursts || blow.speed >= g.toughness * CRACKS_FROM;
  const marked = stands === undefined || bursts ? hard : WEARS.some(by => by === blow.by) || (hard && WEARS_IF_HARD.some(by => by === blow.by));
  if (notGlass || g.going || (g.spared > 0 && blow.speed <= g.struck) || !marked) return false;
  if (crate) {
    if (blow.speed >= g.toughness) g.going = { blow, left: 0 };
    return !!g.going;
  }
  if (corked) g.fizzing ??= { blow, off: 0, lasts: 0, way: 0, bends: 0, bendsFor: 0 };
  if (g.fizzing && g.fizzing.off <= g.fizzing.lasts) return false;
  if (stands !== undefined) g.stood = Math.min(stands + 1, (g.stood ?? 0) + (blow.by === 'anvil' ? stands + 1 : blow.by === 'hammer' ? world.kit.wears : 1));
  const force = bursts ? Math.max(1, blow.speed / g.toughness) : stands === undefined ? blow.speed / g.toughness : CRACKS_FROM + (1 - CRACKS_FROM) * g.stood! / (stands + 1);
  const goes = bursts || (stands === undefined ? force >= 1 || !!goesOff : g.stood! > stands) && !(snaps && !BREAKS_JOINED.some(by => by === blow.by) && world.joints.some(j => j.a.on === g || j.b.on === g));
  const dx = (blow.x - g.x) / scale, dy = (blow.y - g.y) / scale, c = Math.cos(g.a), s = Math.sin(g.a);
  g.marks.push({ step: world.step, x: dx * c + dy * s, y: dy * c - dx * s, force, shatters: goes });
  g.spared = SPARED;
  g.struck = blow.speed;
  if (!g.cracked) g.toughness *= CRACKED_KEEPS;
  g.cracked = true;
  if (goes) g.going = { blow, left: WAYS[GLASS[g.kind].class].after };
  world.events.push({ type: goes ? 'going' : 'cracked', glass: g, blow });
  return goes;
}
