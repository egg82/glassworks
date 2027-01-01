import { FLAKES } from '../../data/flakes.ts';
import { GLASS } from '../../data/glass.ts';
import { SHAPES } from '../moving/shape.ts';
import type { Blow, Glass, World } from '../world.ts';
import { glassNear } from './flat.ts';
import { hit } from './hit.ts';

/** Something goes off. It hits all glass near it, the nearer the harder, each piece on the side that faces it. It frees no rope. */
export function blast(world: World, x: number, y: number, reach: number, hits: number, by: Blow['by']): void {
  const lit: Glass[] = [], small = by === 'flake';
  world.events.push({ type: 'bang', x, y, reach, ...(small && { small }) });
  for (const g of world.glass) {
    // flat glass is so wide that its middle says nothing: it is hit where it is nearest
    const { goesOff, flat } = GLASS[g.kind], at = (flat && glassNear(g, x, y)) || g, half = flat ? 0 : SHAPES[g.kind].halfWidth;
    const dx = at.x - x, dy = at.y - y, far = Math.hypot(dx, dy) || 1, near = Math.max(0, 1 - (far / reach) ** 2);
    // one flake always sets off another that is near, however weak its bang is by then
    const speed = small && goesOff && far < FLAKES.sets ? Math.max(near * hits, g.toughness) : near * hits;
    if (near && hit(world, g, { speed, x: at.x - (dx / far) * half, y: at.y - (dy / far) * half, by }) && goesOff) lit.push(g);
  }
  queue(world, lit, x, y);
}

/** Flakes that a bang has set off wait for each other, the nearest first, so that they go one by one. */
function queue(world: World, lit: Glass[], x: number, y: number): void {
  const waits = world.glass.filter(g => g.going && GLASS[g.kind].goesOff && !lit.includes(g)).map(g => g.going!.left), last = Math.max(0, ...waits), far = (g: Glass) => Math.hypot(g.x - x, g.y - y);
  lit.sort((a, b) => far(a) - far(b)).forEach((g, i) => { g.going!.left = last + FLAKES.gap * (i + 1); });
}

/** Flakes never keep a room open. Once the rest is gone they go off by themselves, from left to right. */
export function goAlone(world: World): void {
  const { hung, smashed } = world.run;
  if (!hung || smashed < hung) return;
  const left = world.glass.filter(g => GLASS[g.kind].goesOff).sort((a, b) => a.x - b.x), [g] = left;
  if (!g || left.some(b => b.going)) return;
  g.spared = 0;
  if (hit(world, g, { speed: g.toughness, x: g.x, y: g.y, by: 'jam' })) g.going!.left = FLAKES.alone;
}
