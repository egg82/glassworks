import { COLOURS } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { BEAM, PLAY } from '../../data/room.ts';
import { hang } from '../run.ts';
import { emptyWorld, type World } from '../world.ts';
import { addGlass, drop, fromRing, neckOf, ring, toBeam, under } from './hang.ts';
import { tie } from './ropes.ts';
import { hangStill } from './still.ts';

const MIDDLE = PLAY.width / 2;

/** The room the page opens on, hung by hand: a knot of four in the middle, the still beside it, and one of most other puzzles. */
export function firstRoom(seed: number, kit: Kit): World {
  const w = emptyWorld(seed, kit);
  // Four on one knot: the first thing anybody will aim at.
  const knot = ring(w, MIDDLE, 128);
  (['bulb', 'bottle', 'wine', 'flask'] as const).forEach((kind, i) => fromRing(w, knot, addGlass(w, kind, MIDDLE + (i - 1.5) * 96, i % 2 ? 480 : 400)));
  // A chain of three.
  const top = drop(w, 'float', 180, 230);
  under(w, under(w, top, 'bottle', 26), 'bulb', 26);
  // The big one, with thin glass in its reach on both sides.
  hangStill(w, 473);
  drop(w, 'flask', 836, 490);
  drop(w, 'wine', 945, 380);
  // A bottle balanced against a demijohn.
  const light = addGlass(w, 'bottle', 1580, 480), heavy = addGlass(w, 'demijohn', 1850, 300);
  tie(w, neckOf(light), neckOf(heavy), [[1580, BEAM + 26], [1840, BEAM + 26]], true);
  toBeam(w, heavy, 40);
  // A single jar with a bulb under it, and a bottle hung low enough to live through its fall.
  under(w, drop(w, 'jar', 2080, 290), 'bulb', 12);
  drop(w, 'decanter', 2300, 640);
  // No two neighbours alike.
  w.glass.filter(g => g.piece !== null).forEach((g, i) => { g.hue = (i * 3) % COLOURS.length; });
  const belly = w.glass.find(g => g.kind === 'belly')!;
  for (const g of w.glass) if (g.piece === null) g.hue = belly.hue;
  hang(w, false);
  return w;
}
