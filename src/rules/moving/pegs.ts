import { BANG } from '../../data/pegs.ts';
import { DT } from '../../data/motion.ts';
import { hit } from '../breaking/hit.ts';
import type { Glass, Peg, World } from '../world.ts';
import { meet, type Contact } from './contacts.ts';
import { SHAPES } from './shape.ts';
import { touch } from './touch.ts';

/** A peg goes off. It hits all glass near it, the nearer the harder. It frees no rope. */
function bang(world: World, peg: Peg): void {
  peg.rests = BANG.rests;
  world.events.push({ type: 'bang', x: peg.x, y: peg.y, reach: world.kit.blast });
  for (const g of world.glass) {
    const dx = g.x - peg.x, dy = g.y - peg.y, far = Math.hypot(dx, dy) || 1, near = Math.max(0, 1 - (far / world.kit.blast) ** 2);
    if (near) hit(world, g, { speed: near * BANG.hits, x: g.x - (dx / far) * SHAPES[g.kind].halfWidth, y: g.y - (dy / far) * SHAPES[g.kind].halfWidth, by: 'peg' });
  }
}

/** Glass that touches a peg glances off it, and sets it off. */
export function meetPegs(world: World, list: Contact[], g: Glass): void {
  for (const peg of world.pegs) {
    if (Math.hypot(g.x - peg.x, g.y - peg.y) > SHAPES[g.kind].reach + peg.r) continue;
    for (const o of g.placed) {
      const t = !g.going && touch(o, peg);
      if (!t) continue;
      meet(world, list, g, null, t, 'peg');
      if (peg.rests <= 0) bang(world, peg);
    }
  }
}

export function restPegs(world: World): void { for (const peg of world.pegs) peg.rests -= DT; }
