import { STEPS_PER_SECOND } from '../src/data/motion.ts';
import { PLAY } from '../src/data/room.ts';
import { part, pathOf } from '../src/rules/hanging/ropes.ts';
import { toyRoom } from '../src/rules/hanging/toy-room.ts';
import { step } from '../src/rules/step.ts';
import { pick } from '../src/rules/random.ts';
import type { Point, World } from '../src/rules/world.ts';

export interface RunReport { seconds: number; hung: number; smashed: number; stillUp: number; lost: number; world: World }

/** A player: given the room before a step, where it presses, if anywhere. */
export type Hand = (world: World) => Point | null;

const SECONDS_BETWEEN_CUTS = 1;
const LONGEST = 60;

/** Something is still on its way: a bolt, glass about to fly apart, or loose glass that hasn't settled. */
export const moving = (world: World): boolean =>
  world.bolts.length > 0 || world.glass.some(g => g.going || (g.free && Math.hypot(g.vx, g.vy) > 45));

/** Lets a hand play a room for `acts` seconds, or until no rope is left, then gives it `settles` at most to lie still. */
export function play(seed: number, hand: Hand, acts: number, settles: number): RunReport {
  const world = toyRoom(seed), hung = world.glass.length;
  let smashed = 0;
  const acting = () => world.ropes.length > 0 && world.step < acts * STEPS_PER_SECOND;
  while (world.step < (acts + settles) * STEPS_PER_SECOND && (acting() || moving(world))) {
    step(world, acting() ? hand(world) : null);
    smashed += world.events.filter(e => e.type === 'shattered').length;
    world.events = [];
  }
  const inside = (x: number, y: number) => x > -60 && x < PLAY.width + 60 && y > -200 && y < PLAY.height + 60;
  return {
    seconds: world.step / STEPS_PER_SECOND, hung, smashed, world,
    stillUp: world.glass.filter(g => !g.free).length,
    lost: world.glass.filter(g => !inside(g.x, g.y)).length,
  };
}

/** Parts a rope a second, at random, until none are left and everything lies still. */
export function wholeRun(seed: number): RunReport {
  const dice = { state: seed ^ 0x5bd1e995 };
  return play(seed, world => {
    if (world.step % (SECONDS_BETWEEN_CUTS * STEPS_PER_SECOND) === 0) {
      const rope = pick(dice, world.ropes), [a, b] = pathOf(rope);
      part(world, rope, 1, (a![0] + b![0]) / 2, (a![1] + b![1]) / 2);
    }
    return null;
  }, LONGEST, 0);
}
