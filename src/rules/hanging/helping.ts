import { COMES } from '../../data/coming.ts';
import { HELPING } from '../../data/helping.ts';
import type { Kit } from '../../data/kit.ts';
import { STEPS_PER_SECOND } from '../../data/motion.ts';
import { HAMMER_LINE } from '../../data/room.ts';
import { FIRE } from '../../data/run.ts';
import { clearedAdds } from '../paying/worth.ts';
import { roll } from '../random.ts';
import { clockOf } from '../run.ts';
import type { Point, World } from '../world.ts';
import { comeIn } from './coming.ts';
import { roomInBits } from './puzzle-room.ts';
import { strip } from './ropes.ts';

/**
 * What `more` glass hangs by, once the run has begun, and that glass for a room that was cleared in time: the steps until it starts to fall, whether it has yet to be caught, what the
 * run had earned by then, how many pieces had hung `before`, the first id of the new glass, and the last press up among the ropes, which waits for it.
 */
export interface Helping { more?: number; helping?: { waits: number; falls: boolean; paid: number; before: number; from: number; kept: Point | null } }

/** More glass starts to fall, or its ropes have caught it. */
export type HelpingEvent = { type: 'helped' } | { type: 'caught' };

/** There is nothing to shoot at yet: the room is empty, or the glass is still falling. */
export const isAwaited = ({ run: { helping } }: World): boolean => !!helping && (helping.waits > 0 || helping.falls);

/** The room is cleared, the fire will still burn when more glass is caught, and there has been none yet. */
function isDue(world: World): boolean {
  const { run } = world;
  return !run.helping && run.hung > 0 && run.smashed >= run.hung && clockOf(world) + HELPING.waits + COMES.caught <= FIRE.burns;
}

/** A room of that many ordinary pieces, hung a bit at a time. The spikes stay where they are, and there are no more rockets, no crystal, no anvil, no china and no corked bottles. A long tube counts beside what a room is asked for, so one that has too many is hung again. */
function* hangMore({ kit, sets }: World, seed: number): Generator<void, World> {
  const pieces = kit.helping, less: Kit = { ...kit, big: false, showpieces: 0, spikes: 0, helping: 0, rockets: 0, crystal: 0, anvil: 0, china: 0, fizz: 0, crate: 0, gilded: 0, sets: [1, 5], pieces: [pieces, pieces] }, dice = { state: seed };
  for (;;) {
    const room = yield* roomInBits(Math.floor(roll(dice) * 2 ** 32), less, false, { owes: [], sets, hung: ['milk'] });
    if (room.run.hung === pieces) return room;
  }
}

/** The hanging that is under way for a run, a bit in every step from its first one, so that no frame is late. It hangs on the seed alone, so a copy of a world, which has none of it, starts again and gets the same room. */
const underWay = new WeakMap<World['run'], { bits: Generator<void, World>; room: World | null }>();

/** Hangs so many more bits of it. Returns the room once it hangs. */
function hangOn(world: World, bits: number): World | null {
  const { run } = world, work = underWay.get(run) ?? { bits: hangMore(world, (run.more ??= Math.floor(roll(world.dice) * 2 ** 32))), room: null };
  underWay.set(run, work);
  for (let i = 0; i < bits && !work.room; i++) work.room = work.bits.next().value ?? null;
  return work.room;
}

/** Moves what hangs in another room into this one, with ids that nothing here has had. */
function moveIn(world: World, { glass, knots, racks, ropes, joints, pegs, run, nextId }: World): void {
  const from = world.nextId;
  for (const one of [...glass, ...knots, ...racks, ...ropes, ...joints]) one.id += from;
  for (const g of glass) {
    g.group += from;
    if (g.piece !== null) g.piece += from;
  }
  world.nextId += nextId;
  world.glass.push(...glass);
  Object.assign(world, { knots, racks, ropes, joints, pegs });
  world.run.hung += run.hung;
  if (world.crossbow) world.crossbow.ropes = ropes.length;
}

/** Runs the second helping on by a step. Returns whether the run is waiting for it, and so can't be over yet. */
export function helpOn(world: World): boolean {
  const { kit, run } = world;
  if (!kit.helping || run.over || run.begun === null) return false;
  if (!run.helping || run.helping.waits) hangOn(world, 1);
  if (isDue(world)) {
    run.earned += clearedAdds(run);
    run.helping = { waits: Math.round(HELPING.waits * STEPS_PER_SECOND), falls: true, paid: run.earned, before: run.hung, from: Infinity, kept: null };
    world.stroke = null;
    strip(world);
    return true;
  }
  if (!run.helping?.waits) return false;
  if (--run.helping.waits) return true;
  run.helping.from = world.nextId;
  moveIn(world, hangOn(world, Infinity)!);
  comeIn(world);
  world.events.push({ type: 'helped' });
  return false;
}

/** A press up among the ropes waits until there is glass to shoot at again, and a later one takes its place. The hammer's never waits. Returns the press for this step. */
export function holdBack(world: World, press: Point | null): Point | null {
  const { coming, run: { helping, over } } = world;
  if (!helping || over) return press;
  if (!helping.waits && helping.falls && (!coming || coming.left <= (COMES.spares - COMES.caught) * STEPS_PER_SECOND)) {
    helping.falls = false;
    world.events.push({ type: 'caught' });
  }
  if (press && isAwaited(world) && press[1] < HAMMER_LINE) helping.kept = press;
  else if (press) return press;
  if (isAwaited(world)) return null;
  const { kept } = helping;
  helping.kept = null;
  return kept;
}
