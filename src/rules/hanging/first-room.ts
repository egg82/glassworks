import { COLOURS } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { PLAY } from '../../data/room.ts';
import { hang } from '../run.ts';
import { emptyWorld, type World } from '../world.ts';
import { drop, under } from './hang.ts';

/** The room a new game opens on, hung by hand: a bottle low enough to live through its fall, and two pieces tied to each other, so that there is a choice of rope. */
export function firstRoom(seed: number, kit: Kit): World {
  const w = emptyWorld(seed, kit), middle = PLAY.width / 2;
  drop(w, 'bottle', middle - 330, 660);
  under(w, drop(w, 'flask', middle + 300, 330), 'bulb', 110);
  w.glass.forEach((g, i) => { g.hue = (i * 3) % COLOURS.length; });
  w.sets = ['one', 'pair'];
  hang(w, false);
  return w;
}
