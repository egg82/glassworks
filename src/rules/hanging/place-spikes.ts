import { GLASS } from '../../data/glass.ts';
import { PLAY } from '../../data/room.ts';
import { SPIKES } from '../../data/spikes.ts';
import { SHAPES } from '../moving/shape.ts';
import { pick } from '../random.ts';
import type { World } from '../world.ts';

/** Lays the strip under one of the thick pieces, but not under the big one, which breaks by its own weight. */
export function placeSpikes(world: World): void {
  const half = world.kit.spikes / 2, least = half + SPIKES.fromWall, { glass } = world;
  if (!half) return;
  const at = (x: number) => Math.max(least, Math.min(PLAY.width - least, x)), big = glass.find(g => g.kind === 'belly');
  const clear = glass.filter(g => g !== big && (!big || Math.abs(at(g.x) - big.x) > half + SHAPES.belly.halfWidth + SPIKES.fromBig)), thick = clear.filter(g => GLASS[g.kind].class === 'thick' && Math.abs(at(g.x) - g.x) <= SPIKES.off);
  const over = [thick, clear, glass].find(some => some.length);
  if (over) world.spikes = { x: at(pick(world.dice, over).x), half, up: 0, vy: 0, placed: [] };
}
