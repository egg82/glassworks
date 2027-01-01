import { CRYSTAL } from '../../data/crystal.ts';
import { GLASS } from '../../data/glass.ts';
import { DT, STEPS_PER_SECOND } from '../../data/motion.ts';
import { isComing } from '../hanging/coming.ts';
import type { Glass, World } from '../world.ts';
import { hit } from './hit.ts';

/** A ring that runs out from broken crystal: where that was, and how far it has got. */
interface Runs { x: number; y: number; r: number }
/**
 * `ring` is that of the crystal that broke first. It is there until no crystal is left to break. `rang` is the step in which crystal last broke.
 * `hums` are the short ones, one for each crystal that broke by thin glass, with the ids of what each takes along.
 */
export interface Ringing { ring?: Runs; rang?: number; hums?: (Runs & { takes: number[] })[] }

const crystal = ({ glass }: World): Glass[] => glass.filter(g => GLASS[g.kind].rings && !g.going);
const off = (from: { x: number; y: number }, g: Glass): number => Math.hypot(from.x - g.x, from.y - g.y);

/** Whether crystal has to wait, since another piece broke only just now, whatever broke it. */
export const mustWait = ({ step, run: { rang } }: World, g: Glass): boolean => !!GLASS[g.kind].rings && rang !== undefined && step - rang < CRYSTAL.rests * STEPS_PER_SECOND;

/** Whether the short ring of crystal close by could break it: whole thin glass that hangs by itself, and isn't crystal. */
export const isFrail = (world: World, g: Glass): boolean => {
  const { class: how, notGlass, goesOff, rings } = GLASS[g.kind];
  return how === 'thin' && !notGlass && !goesOff && !rings && !g.balls && !g.free && !g.going && !isComing(world, g) && !world.joints.some(j => j.a.on === g || j.b.on === g);
};

/** Crystal broke. It takes the nearest thin glass along, if the kit says so, and starts the one ring of the room, unless that runs already or there is no other crystal. */
export function ringFrom(world: World, g: Glass): void {
  if (!GLASS[g.kind].rings) return;
  const { run, kit } = world, { x, y } = g;
  run.rang = world.step;
  const takes = world.glass.filter(o => off(g, o) < kit.hums && isFrail(world, o)).sort((a, b) => off(g, a) - off(g, b)).slice(0, CRYSTAL.hum.most).map(o => o.id);
  if (takes.length) (run.hums ??= []).push({ x, y, r: 0, takes });
  if (crystal(world).length) run.ring ??= { x, y, r: 0 };
}

function shatter(world: World, g: Glass, from: Runs): void {
  const far = off(from, g) || 1;
  g.spared = 0;
  hit(world, g, { speed: g.toughness, x: g.x + ((from.x - g.x) / far) * 20, y: g.y + ((from.y - g.y) / far) * 20, by: 'ring' });
}

/** Runs the short rings out by a step. What one takes breaks as it gets there, or where it ends if that has swung away. */
function humOn(world: World): void {
  const { run, kit } = world;
  if (!run.hums) return;
  for (const h of run.hums) {
    h.r += CRYSTAL.hum.runs * DT;
    for (const g of world.glass) if (h.takes.includes(g.id) && !g.going && h.r >= Math.min(kit.hums, off(h, g))) shatter(world, g, h);
    h.takes = h.takes.filter(id => world.glass.some(g => g.id === id && !g.going));
  }
  run.hums = run.hums.filter(h => h.takes.length);
  if (!run.hums.length) delete run.hums;
}

/** Runs the rings out by a step, and breaks what they have got to, wherever that is by now: crystal one at a time, the nearest first. They stand still while glass is coming in. */
export function ringOn(world: World): void {
  const { ring } = world.run;
  if (world.coming) return;
  humOn(world);
  if (!ring) return;
  ring.r += CRYSTAL.runs * DT;
  const next = crystal(world).filter(g => off(ring, g) <= ring.r).sort((a, b) => off(ring, a) - off(ring, b))[0];
  if (next && !mustWait(world, next) && !world.glass.some(g => GLASS[g.kind].rings && g.going)) shatter(world, next, ring);
  if (!crystal(world).length) delete world.run.ring;
}
