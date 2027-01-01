import { BANG } from '../../data/pegs.ts';
import { GLASS } from '../../data/glass.ts';
import { DT } from '../../data/motion.ts';
import { blast } from '../breaking/blast.ts';
import type { Glass, Peg, World } from '../world.ts';
import { meet, type Contact } from './contacts.ts';
import { SHAPES } from './shape.ts';
import { touch } from './touch.ts';

/** A peg goes off, and is dark for a while. */
function bang(world: World, peg: Peg): void {
  peg.rests = BANG.rests;
  blast(world, peg.x, peg.y, world.kit.blast, BANG.hits, 'peg');
}

/** Glass that touches a peg glances off it, and sets it off, unless it goes off itself. What smashes isn't turned aside. They are in the wall while glass is coming in or awaited. */
export function meetPegs(world: World, list: Contact[], g: Glass): void {
  if (world.coming || world.run.helping?.waits) return;
  for (const peg of world.pegs) {
    if (Math.hypot(g.x - peg.x, g.y - peg.y) > SHAPES[g.kind].reach + peg.r) continue;
    for (const o of g.placed) {
      const t = !g.going && touch(o, peg);
      if (!t) continue;
      if (!GLASS[g.kind].smashes) meet(world, list, g, null, t, 'peg');
      if (peg.rests <= 0 && !GLASS[g.kind].goesOff) bang(world, peg);
    }
  }
}

export function restPegs(world: World): void { for (const peg of world.pegs) peg.rests -= DT; }
