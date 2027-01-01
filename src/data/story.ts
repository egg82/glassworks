import type { Light, Rgb } from './light.ts';
import { ROSE } from './room.ts';

/** The start of a new game, in seconds from the press that lights the fire. The pause before the last of the other windows is the joke. */
export const START = {
  /** A press this soon is the second half of a double click, and skips nothing. */
  deaf: 0.4,
  /** The round window goes from the furnace's side to the other, and takes this long. */
  breaks: 0.3, across: 0.34,
  /** Other windows break out of sight: when, from which side, how loud beside the round one, and how much lower for being far off. */
  others: [{ at: 1.1, pan: -0.75, level: 0.5, rate: 0.84 }, { at: 1.6, pan: 0.75, level: 0.42, rate: 0.92 }, { at: 2.7, pan: -0.3, level: 0.16, rate: 0.68 }],
  writes: 3.3, writesFor: 0.6,
  pulls: 4.9, ends: 6.4,
} as const;

/** The same window in the left wall by day, and what reaches everywhere then. */
export const SUNLIGHT: Pick<Light, 'tint' | 'strength'> = { tint: [1, 0.86, 0.64], strength: 4.6 };
export const DAY_AIR: Rgb = [0.56, 0.54, 0.5];

/** Seconds that a pull takes to draw everything in, and the other side to open after it. */
export const PULL = { takes: START.ends - START.pulls, opens: 0.4, at: [ROSE.x, ROSE.y], wide: ROSE.r } as const;

/** The note on the back wall: its middle, its size and its tilt. */
export const NOTE = { x: 1912, y: 510, width: 234, height: 168, tilt: -0.035 } as const;

/** The light on the note at the start of a new game: where it comes from, how strong it is by day and once the room is dark, against 1 for a flame, and how fast it follows, in parts a second. */
export const LAMP = { x: NOTE.x, y: NOTE.y - 60, day: 2.8, dusk: 3, follows: 5 } as const;

/** The clock on the back wall: its middle, how far out its rim reaches, and the time, which never changes. */
export const WALL_CLOCK = { x: 520, y: 400, r: 85, hour: 5, minute: 52 } as const;

/** The chair at the back wall. `picture` is a file in the folder `art` beside the page, and without it there is no chair. `x` is its middle, and `foot` is where its picture ends. */
export const CHAIR = { picture: 'chair-34d01861.webp', x: 464, foot: 1148, width: 263, height: 434 } as const;

/** The glass in the window before it broke, as numbers of glass colours. Petals, rounds and what lies between them go by turns. */
export const OLD_GLASS = { middle: [1, 1], petal: [0, 3], round: [1, 5], between: [2, 4] } as const;
