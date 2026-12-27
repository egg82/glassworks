import { STEPS_PER_SECOND } from '../src/data/motion.ts';
import { HAMMER_LINE, PLAY } from '../src/data/room.ts';
import { pathOf } from '../src/rules/hanging/ropes.ts';
import { ready } from '../src/rules/paying/heat.ts';
import { between, pick, roll, type Dice } from '../src/rules/random.ts';
import { moving } from '../src/rules/run.ts';
import { step } from '../src/rules/step.ts';
import type { Point, World } from '../src/rules/world.ts';
import type { Hand } from './whole-run.ts';

/** Fires anywhere above the hammer's line, the moment a burner is lit. */
export function sprayer(seed: number): Hand {
  const dice = { state: seed ^ 0x2545f491 };
  return world => (ready(world.heat) ? [between(dice, 0, PLAY.width), between(dice, 0, HAMMER_LINE)] : null);
}

/** How many shots the aimer tries, and how long it watches each. */
const TRIES = 16;
const WATCHES = 2.4;
/** It shoots again once the room is quiet after the first wait, and after the second whatever the room does. */
const WAITS = { quiet: 1, anyway: 4.5 } as const;

/** A place on some rope. */
function onARope(world: World, dice: Dice): Point {
  const path = pathOf(pick(dice, world.ropes)), i = 1 + Math.floor(roll(dice) * (path.length - 1)), f = between(dice, 0.1, 0.9);
  const [ax, ay] = path[i - 1]!, [bx, by] = path[i]!;
  return [ax + (bx - ax) * f, ay + (by - ay) * f];
}

/** How much glass a shot breaks, tried in a copy of the room. */
function worth(world: World, shot: Point): number {
  const copy = structuredClone(world);
  copy.events = [];
  step(copy, shot);
  for (let i = 1; i < WATCHES * STEPS_PER_SECOND; i++) step(copy);
  return copy.events.filter(e => e.type === 'shattered').length;
}

/** Tries shots in a copy of the room and takes the one that breaks most. */
export function aimer(seed: number): Hand {
  const dice = { state: seed ^ 0x6c078965 };
  let last = -Infinity;
  return world => {
    const since = (world.step - last) / STEPS_PER_SECOND;
    if (!ready(world.heat) || !(since > WAITS.anyway || (since > WAITS.quiet && !moving(world)))) return null;
    last = world.step;
    let top: Point | null = null, most = -1;
    for (let i = 0; i < TRIES; i++) {
      const shot = onARope(world, dice);
      if (shot[1] >= HAMMER_LINE) continue;
      const got = worth(world, shot);
      if (got > most) { most = got; top = shot; }
    }
    return top;
  };
}
