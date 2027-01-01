import { GLASS } from '../../data/glass.ts';
import { PLAY } from '../../data/room.ts';
import { SPIKES } from '../../data/spikes.ts';
import { SHAPES } from '../moving/shape.ts';
import { pick } from '../random.ts';
import type { World } from '../world.ts';

/**
 * Lays the strip under one of the thick pieces that a landing can shatter, or failing that under any piece. It runs up to a wall or
 * leaves room beside it, and keeps from under the big one, which breaks by its own weight. So a piece can hang over one side of it.
 */
export function placeSpikes(world: World): void {
  const half = world.kit.spikes / 2, least = half + SPIKES.fromWall, { glass } = world;
  if (!half) return;
  const big = glass.find(g => GLASS[g.kind].big), off = half + (big ? SHAPES[big.kind].halfWidth : 0) + SPIKES.fromBig;
  const clear = (x: number) => (big && Math.abs(x - big.x) < off ? big.x + (x < big.x ? -off : off) : x), fromLeft = (x: number) => (x >= least ? x : x < half + SPIKES.fromWall / 2 ? half : least);
  const inside = (x: number) => (x < PLAY.width / 2 ? fromLeft(x) : PLAY.width - fromLeft(PLAY.width - x));
  const under = glass.filter(g => g !== big).map(g => ({ g, x: inside(clear(g.x)) })).filter(({ g, x }) => clear(x) === x && Math.abs(x - g.x) <= half - SPIKES.within);
  const over = [under.filter(({ g: { kind } }) => GLASS[kind].class === 'thick' && GLASS[kind].stands === undefined), under].find(some => some.length);
  if (over) world.spikes = { x: pick(world.dice, over).x, half, up: 0, vy: 0, placed: [] };
}
