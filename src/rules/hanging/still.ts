import { BEAM } from '../../data/room.ts';
import { STILL } from '../../data/still.ts';
import type { Glass, World } from '../world.ts';
import { addGlass } from './hang.ts';
import { join } from './joints.ts';
import { letGo, tie } from './ropes.ts';

/** Hangs the big one: a belly on three ropes, and every other part held to it by glass joints. It counts as one piece. */
export function hangStill(world: World, x: number): Glass {
  const { y } = STILL, belly = addGlass(world, 'belly', x, y), all = [belly];
  for (const { kind, at, turn = 0, to, joint } of STILL.parts) {
    const part = addGlass(world, kind, x + at[0], y + at[1]);
    part.a = part.oa = turn;
    part.hue = belly.hue;
    part.piece = null;
    join(world, all[to]!, part, x + joint[0], y + joint[1]);
    all.push(part);
  }
  for (const [tx, ty, out, slips] of STILL.ropes) tie(world, { on: null, x: x + tx + out, y: BEAM }, { on: belly, x: tx, y: ty }).slips = slips;
  letGo(world);
  return belly;
}
