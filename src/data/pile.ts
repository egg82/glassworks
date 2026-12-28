import { FLOOR, PLAY } from './room.ts';

/** The broken glass on the floor. How deep it lies is only drawn: the rules are told it when the pile is pushed, and nothing in a run depends on it. */
export const PILE = {
  /** The deepest it gets, in the middle of the room and at the sides. */
  middle: 100, sides: 160,
  /** How much depth a shard adds, as a share of its area. Less than 1, so each part of the pile is covered several times over. */
  share: 0.3,
  /** Its height is kept for columns this wide. One can stand this much above the next before it slumps. */
  column: 8, steepest: 5,
  /** The front edge of the pile lies this far below the line the glass stands on. */
  front: 30,
  /** Glass stands in the pile up to about here above the floor. */
  ankles: 18,
} as const;

/** How many of those columns there are. */
export const COLUMNS = Math.ceil(PLAY.width / PILE.column) + 1;

/** What the pile is painted on, in play units: the bottom of the play area, with room for shards that stick up out of the top. */
export const BED = { width: PLAY.width, top: PLAY.height - 300, height: 300 } as const;

/** The deepest the pile gets at a place. */
export function deepest(x: number): number {
  const out = Math.min(1, Math.max(0, (Math.abs((x / PLAY.width) * 2 - 1) - 0.3) / 0.7));
  return PILE.middle + (PILE.sides - PILE.middle) * out * out * (3 - 2 * out);
}

/** Where a shard at `x` lies: `lane` is 0 for the back of the pile, along its top, and 1 for its front edge. */
export const surface = (depth: number, lane: number): number => FLOOR - depth * (1 - lane) + PILE.front * lane;

/** A pile worth this much is filled to all but 1/e of its deepest. Fitted to six series of 14 bot runs. */
export const FILLS = 560;

/** The heap that a push gathers. */
export const HEAP = {
  /** How tall and how long it gets. What doesn't fit into that is still in it, only not seen. */
  tallest: 200, longest: 480,
  /** How tall it stands for its length, until it is at its tallest. */
  steep: 0.6,
  /** Let go, it runs on to this many times its length, and falls back this far behind the hand. */
  runs: 1.2, back: 90,
} as const;

/** Pushing the pile along the floor. */
export const SWEEP = {
  /** A hand this near to an end of the floor, as a share of its width, is at that end. */
  near: 0.1,
  /** The heap follows the hand, but no faster than this, in play units a second. */
  fastest: 3500,
  /** Seconds a heap takes to run out flat once it is let go. */
  slumps: 0.3,
  /** A press on the floor that has moved this far sideways is a push. */
  starts: 12,
  /** Seconds until broken glass has come down, about, and how far to each side of its place it scatters. */
  falls: 1.2, scatters: 150,
} as const;
