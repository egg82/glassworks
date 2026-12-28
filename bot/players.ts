import { STEPS_PER_SECOND } from '../src/data/motion.ts';
import { STREAK } from '../src/data/bolt.ts';
import { HAMMER_LINE, PLAY } from '../src/data/room.ts';
import { pathOf } from '../src/rules/hanging/ropes.ts';
import { ready } from '../src/rules/paying/heat.ts';
import { between, pick, roll, type Dice } from '../src/rules/random.ts';
import { moving } from '../src/rules/run.ts';
import { step } from '../src/rules/step.ts';
import type { Point, World } from '../src/rules/world.ts';
import type { Hand } from './whole-run.ts';

/** Seconds between a sprayer's strokes. One that crosses nothing is free, so heat alone would let it draw without end. */
const BETWEEN_STROKES = 0.25;

/** Fires anywhere above the hammer's line, the moment a burner is lit, or draws from anywhere to anywhere. */
export function sprayer(seed: number): Hand {
  const dice = { state: seed ^ 0x2545f491 }, anywhere = (): Point => [between(dice, 0, PLAY.width), between(dice, 0, HAMMER_LINE)];
  let last = -Infinity;
  return world => {
    if (!ready(world.heat)) return null;
    if (world.fire === 'bolt') return [anywhere()];
    if (world.step - last < BETWEEN_STROKES * STEPS_PER_SECOND) return null;
    last = world.step;
    return [anywhere(), anywhere()];
  };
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

/** A stroke through a place, at any angle, that starts just before it and goes on as far as it can. */
function strokeThrough([x, y]: Point, dice: Dice): Point[] {
  const turn = between(dice, 0, Math.PI * 2), before = between(dice, 0, 60), c = Math.cos(turn), s = Math.sin(turn);
  const above = (h: number) => Math.min(h, HAMMER_LINE - 1);
  return [[x - c * before, above(y - s * before)], [x + c * STREAK.carries, above(y + s * STREAK.carries)]];
}

/** How much glass that counts a shot breaks, tried in a copy of the room. */
function worth(world: World, [press, ...drawn]: Point[]): number {
  const copy = structuredClone(world);
  copy.events = [];
  step(copy, press, drawn);
  for (let i = 1; i < WATCHES * STEPS_PER_SECOND; i++) step(copy);
  return copy.events.filter(e => e.type === 'shattered' && e.glass.piece !== null).length;
}

/** How often a player shot, and how often it had to wait for a burner first. */
export interface Tally { shots: number; heldUp: number }

/** Tries shots in a copy of the room and takes the one that smashes most. */
export function aimer(seed: number, tally: Tally = { shots: 0, heldUp: 0 }): Hand {
  const dice = { state: seed ^ 0x6c078965 };
  let last = -Infinity, waiting = false;
  return world => {
    const since = (world.step - last) / STEPS_PER_SECOND;
    if (!(since > WAITS.anyway || (since > WAITS.quiet && !moving(world)))) return null;
    if (!ready(world.heat)) {
      if (!waiting) tally.heldUp++;
      waiting = true;
      return null;
    }
    waiting = false;
    tally.shots++;
    last = world.step;
    let top: Point[] | null = null, most = -1;
    for (let i = 0; i < TRIES; i++) {
      const at = onARope(world, dice);
      if (at[1] >= HAMMER_LINE) continue;
      const shot = world.fire === 'bolt' ? [at] : strokeThrough(at, dice);
      const got = worth(world, shot);
      if (got > most) { most = got; top = shot; }
    }
    return top;
  };
}
