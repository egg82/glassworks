import { STEPS_PER_SECOND } from '../src/data/motion.ts';
import { PLAY } from '../src/data/room.ts';
import { part, pathOf } from '../src/rules/hanging/ropes.ts';
import { toyRoom } from '../src/rules/hanging/toy-room.ts';
import { step } from '../src/rules/step.ts';
import { pick } from '../src/rules/random.ts';
import type { World } from '../src/rules/world.ts';

export interface RunReport { seconds: number; hung: number; smashed: number; stillUp: number; lost: number; world: World }

const SECONDS_BETWEEN_CUTS = 1;
const LONGEST = 60;

/** Lets a hand act on a room before each step, until no rope is left and everything lies still, or for `longest` seconds. */
function play(seed: number, hand: (world: World) => void, longest: number): RunReport {
  const world = toyRoom(seed), hung = world.glass.length;
  let smashed = 0;
  const moving = () => world.glass.some(g => g.free && Math.hypot(g.vx, g.vy) > 45);
  while (world.step < longest * STEPS_PER_SECOND && (world.ropes.length || moving())) {
    hand(world);
    step(world);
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
    if (world.ropes.length && world.step % (SECONDS_BETWEEN_CUTS * STEPS_PER_SECOND) === 0) {
      const rope = pick(dice, world.ropes), [a, b] = pathOf(rope);
      part(world, rope, 1, (a![0] + b![0]) / 2, (a![1] + b![1]) / 2);
    }
  }, LONGEST);
}
