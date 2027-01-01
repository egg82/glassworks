import { STEPS_PER_SECOND } from '../src/data/motion.ts';
import { STREAK } from '../src/data/bolt.ts';
import { GLASS } from '../src/data/glass.ts';
import { HAMMER_LINE, PLAY } from '../src/data/room.ts';
import { isAwaited } from '../src/rules/hanging/helping.ts';
import { burns, pathOf } from '../src/rules/hanging/ropes.ts';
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

/** How a player swings: seconds between looks at the floor, how far off the pointer lands, and how often a look turns into a swing. */
export interface Swings { every: number; off: number; often: number }
export const DEFT: Swings = { every: 0.35, off: 15, often: 1 }, CLUMSY: Swings = { every: 0.8, off: 90, often: 0.5 };

/** Gives a player a hammer too. It goes for the piece nearest the floor, where it was a moment ago, whenever the first hand has nothing to do. With a steady arm it holds the hammer down there until it looks again. */
export function withHammer(hand: Hand, seed: number, { every, off, often }: Swings): Hand {
  const dice = { state: seed ^ 0x3c6ef372 };
  let held: Point | null = null;
  return world => {
    const shot = world.ropes.some(burns) && !isAwaited(world) ? hand(world) : null;
    const { steady } = world.kit, falls = (seconds: number) => world.step % Math.round(seconds * STEPS_PER_SECOND) === 0;
    if (shot) return shot;
    if (!falls(every) || roll(dice) > often) return held && steady && falls(steady) ? [held] : null;
    const low = world.glass.filter(g => g.free && !GLASS[g.kind].notGlass && g.y > HAMMER_LINE).sort((a, b) => b.y - a.y)[0];
    held = low ? [low.x + between(dice, -off, off), Math.max(HAMMER_LINE, Math.min(PLAY.height, low.y + between(dice, -off, off)))] : null;
    return held && [held];
  };
}

/** How many shots the aimer tries, and how long it watches each. */
const TRIES = 16;
const WATCHES = 2.4;
/** It shoots again once the room is quiet after the first wait, and after the second whatever the room does. */
const WAITS = { quiet: 1, anyway: 4.5 } as const;

/** A place on some rope. */
function onARope(world: World, dice: Dice): Point {
  const path = pathOf(pick(dice, world.ropes.filter(burns))), i = 1 + Math.floor(roll(dice) * (path.length - 1)), f = between(dice, 0.1, 0.9);
  const [ax, ay] = path[i - 1]!, [bx, by] = path[i]!;
  return [ax + (bx - ax) * f, ay + (by - ay) * f];
}

/** Seconds between shots, and how far off each lands, for a beginner and for a quick player who often misses. */
export const BEGINNER = { every: 1.5, off: 60 } as const, QUICK = { every: 0.5, off: 60 } as const;

/** Picks any rope and aims at it badly, that many seconds after the last shot, or as soon as a burner is lit. */
export function misser(seed: number, tally: Tally, { every, off }: { every: number; off: number }): Hand {
  const dice = { state: seed ^ 0x1b873593 }, by = () => between(dice, -off, off);
  let last = -Infinity, waiting = false;
  return world => {
    if ((world.step - last) / STEPS_PER_SECOND < every) return null;
    if (!ready(world.heat)) {
      if (!waiting) tally.heldUp++;
      waiting = true;
      tally.waited += 1 / STEPS_PER_SECOND;
      return null;
    }
    waiting = false;
    tally.shots++;
    last = world.step;
    const [x, y] = onARope(world, dice);
    return [[x + by(), Math.min(HAMMER_LINE - 1, y + by())]];
  };
}

/** Gives a player balls to throw while there are any: at any piece that hangs, as often and as badly as it fires. */
export function withBalls(hand: Hand, seed: number, { every, off }: { every: number; off: number }): Hand {
  const dice = { state: seed ^ 0x5f356495 }, by = () => between(dice, -off, off);
  let last = -Infinity;
  return world => {
    const up = world.steel.left ? world.glass.filter(g => !g.free && g.piece !== null) : [];
    if (!up.length) return hand(world);
    if ((world.step - last) / STEPS_PER_SECOND < every) return null;
    last = world.step;
    const { x, y } = pick(dice, up);
    return [[x + by(), Math.min(HAMMER_LINE - 1, y + by())]];
  };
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

/** How often a player shot, how often it had to wait for a burner first, and for how many seconds in all. */
export interface Tally { shots: number; heldUp: number; waited: number }

/** Tries shots in a copy of the room and takes the one that smashes most. With `every` it shoots that many seconds apart, whatever the room does. */
export function aimer(seed: number, tally: Tally = { shots: 0, heldUp: 0, waited: 0 }, every?: number): Hand {
  const dice = { state: seed ^ 0x6c078965 };
  let last = -Infinity, waiting = false;
  return world => {
    const since = (world.step - last) / STEPS_PER_SECOND;
    if (every ? since < every : !(since > WAITS.anyway || (since > WAITS.quiet && !moving(world)))) return null;
    if (!ready(world.heat)) {
      if (!waiting) tally.heldUp++;
      waiting = true;
      tally.waited += 1 / STEPS_PER_SECOND;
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
