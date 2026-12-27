import { BEAM, PLAY } from '../../data/room.ts';
import { hang } from '../run.ts';
import { emptyWorld, type World } from '../world.ts';
import { addGlass, drop, fromRing, neckOf, ring, toBeam, under } from './hang.ts';
import { tie } from './ropes.ts';

const MIDDLE = PLAY.width / 2;

/** The room the page opens on, hung by hand: a knot of four in the middle, and one of each other puzzle beside it. */
export function firstRoom(seed: number): World {
  const w = emptyWorld(seed);
  // Four on one knot: the first thing anybody will aim at.
  const knot = ring(w, MIDDLE, 128);
  (['bulb', 'bottle', 'wine', 'flask'] as const).forEach((kind, i) => fromRing(w, knot, addGlass(w, kind, MIDDLE + (i - 1.5) * 96, i % 2 ? 480 : 400)));
  // A chain of three.
  const top = drop(w, 'float', 180, 230);
  under(w, under(w, top, 'bottle', 26), 'bulb', 26);
  // A jar held to one side: part the short rope and it swings through three neighbours.
  const jar = addGlass(w, 'jar', 400, 320);
  toBeam(w, jar, -46);
  toBeam(w, jar, 300);
  drop(w, 'flask', 610, 470);
  drop(w, 'decanter', 760, 500);
  drop(w, 'wine', 910, 440);
  // A bottle balanced against a demijohn.
  const light = addGlass(w, 'bottle', 1580, 480), heavy = addGlass(w, 'demijohn', 1850, 300);
  tie(w, neckOf(light), neckOf(heavy), [[1580, BEAM + 26], [1840, BEAM + 26]], true);
  toBeam(w, heavy, 40);
  // A single jar with a bulb under it, and a bottle hung low enough to live through its fall.
  under(w, drop(w, 'jar', 2080, 290), 'bulb', 12);
  drop(w, 'decanter', 2300, 640);
  // No two neighbours alike.
  w.glass.forEach((g, i) => { g.hue = (i * 3) % 4; });
  hang(w, false);
  return w;
}
