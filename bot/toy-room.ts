import { SMALL, THICK } from '../src/data/glass.ts';
import type { Kit } from '../src/data/kit.ts';
import { BEAM, HAMMER_LINE, PLAY } from '../src/data/room.ts';
import { move } from '../src/rules/moving/step.ts';
import { SHAPES } from '../src/rules/moving/shape.ts';
import { hang } from '../src/rules/run.ts';
import { between, pick, roll } from '../src/rules/random.ts';
import { emptyWorld, type Point, type World } from '../src/rules/world.ts';
import { STILL } from '../src/data/still.ts';
import { addGlass, drop, neckOf, toBeam, under } from '../src/rules/hanging/hang.ts';
import { tie } from '../src/rules/hanging/ropes.ts';
import { hangStill } from '../src/rules/hanging/still.ts';

/** Rooms like the toy's, one group beside the next, until the puzzle rooms take over. */
type Group = 'still' | 'one' | 'stack' | 'thick' | 'swing' | 'pulley';
const COLUMNS: Record<Group, number> = { still: 4, swing: 4, pulley: 3, thick: 1, one: 1, stack: 1 };
const MARGIN = 45;
const TRIES = 80;
const SETTLE_STEPS = 225;

const height = (v: number) => BEAM + (v - BEAM) * 0.86;

/** Where a group's columns are: column `i`, and which way the group faces. */
interface Place { at(i: number): number; facing: number }

const BUILD: Record<Group, (w: World, p: Place) => void> = {
  still(w, { at }) { hangStill(w, (at(0) + at(3) + STILL.left - STILL.right) / 2); },
  one(w, { at }) {
    const x = at(0);
    if (roll(w.dice) < 0.35) {
      const b = addGlass(w, pick(w.dice, SMALL), x, height(between(w.dice, 230, 400)));
      toBeam(w, b, -between(w.dice, 35, 60));
      toBeam(w, b, between(w.dice, 35, 60));
    } else drop(w, pick(w.dice, SMALL), x, height(between(w.dice, 210, 420)));
  },
  stack(w, { at }) {
    const top = drop(w, pick(w.dice, SMALL), at(0), height(between(w.dice, 195, 225)));
    under(w, top, pick(w.dice, SMALL), between(w.dice, 14, 40));
  },
  thick(w, { at }) {
    const b = drop(w, pick(w.dice, THICK), at(0), height(between(w.dice, 225, 260)));
    if (roll(w.dice) < 0.6) under(w, b, pick(w.dice, SMALL), 10);
  },
  /** Held up to one side on a long rope: part the short one and it swings through its neighbours. */
  swing(w, { at, facing }) {
    const b = addGlass(w, pick(w.dice, ['jar', 'demijohn'] as const), at(0) + facing * 6, height(between(w.dice, 272, 292)));
    toBeam(w, b, -facing * 46);
    toBeam(w, b, at(1.95) - b.x);
    drop(w, pick(w.dice, SMALL), at(1.12), height(between(w.dice, 395, 425)));
    drop(w, pick(w.dice, SMALL), at(2), height(between(w.dice, 400, 435)));
    drop(w, pick(w.dice, SMALL), at(3), height(between(w.dice, 350, 420)));
  },
  /** A small piece balanced against a held thick one, which snatches it up when let go. */
  pulley(w, { at, facing }) {
    const light = addGlass(w, pick(w.dice, SMALL), at(0), height(between(w.dice, 370, 420)));
    const heavy = addGlass(w, pick(w.dice, ['jar', 'demijohn'] as const), at(2), height(between(w.dice, 250, 275)));
    const wheels: Point[] = [[at(0), BEAM + 26], [at(2) - facing * 10, BEAM + 26]];
    tie(w, neckOf(light), neckOf(heavy), wheels, true);
    toBeam(w, heavy, facing * 34);
    drop(w, pick(w.dice, SMALL), at(1), height(between(w.dice, 260, 400)));
  },
};

function groups(w: World, columns: number): Group[] {
  const set: Group[] = ['still', 'swing', 'pulley'];
  let left = columns - COLUMNS.still - COLUMNS.swing - COLUMNS.pulley, thick = 3;
  while (left-- > 0) set.push(thick-- > 0 ? 'thick' : roll(w.dice) < 0.5 ? 'stack' : 'one');
  for (let i = set.length - 1; i > 0; i--) {
    const j = Math.floor(roll(w.dice) * (i + 1));
    [set[i], set[j]] = [set[j]!, set[i]!];
  }
  return set;
}

function rig(w: World): void {
  const columns = Math.floor((PLAY.width - 2 * MARGIN) / 160), pitch = (PLAY.width - 2 * MARGIN) / columns;
  let first = 0;
  for (const g of groups(w, columns)) {
    const n = COLUMNS[g], flip = roll(w.dice) < 0.5, from = first;
    BUILD[g](w, {
      facing: flip ? -1 : 1,
      at: i => MARGIN + pitch * ((flip ? from + n - 1 - i : from + i) + 0.5),
    });
    first += n;
  }
}

/** Nothing touches, and nothing hangs in reach of the hammer. */
function hangsWell(w: World): boolean {
  for (let i = 0; i < SETTLE_STEPS; i++) {
    move(w);
    if (w.touching.length) return false;
    for (const b of w.glass) {
      const s = SHAPES[b.kind];
      if (b.x < s.halfWidth + 8 || b.x > PLAY.width - s.halfWidth - 8 || b.y + s.foot > HAMMER_LINE - 8) return false;
    }
  }
  return true;
}

/** `clockRuns` starts the run at once, as every room but the first does. */
export function toyRoom(seed: number, kit: Kit, clockRuns = false): World {
  const w = emptyWorld(seed, kit);
  for (let i = 0; i < TRIES; i++) {
    w.glass = [];
    w.ropes = [];
    w.joints = [];
    rig(w);
    if (hangsWell(w)) break;
  }
  for (const b of w.glass) b.vx = b.vy = b.w = 0;
  w.step = 0;
  hang(w, clockRuns);
  w.events = [];
  return w;
}
