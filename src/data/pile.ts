import { SIDE } from './light.ts';
import { FLOOR, PLAY } from './room.ts';

/** The broken glass on the floor. It is only drawn: the rules know nothing of it. */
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

/** The pile runs on past each side of the play area for this many columns, thinning out along the foot of the wall. */
export const EDGE = 32;

/** What the pile is painted on, in play units: the bottom of the room, with space for shards that stick up out of the top. */
export const BED = { left: -EDGE * PILE.column, width: PLAY.width + 2 * EDGE * PILE.column, top: PLAY.height - 300, height: 300 } as const;

/** How far a place is past the side of the play area, or 0 inside it. */
const past = (x: number): number => Math.max(0, -x, x - PLAY.width);
/** How deep glass can lie before it would hide the foot of a side wall. */
export const underWall = (x: number): number => (past(x) ? Math.max(0, FLOOR - SIDE.foot - past(x) * SIDE.falls) : Infinity);

/** The deepest the pile gets at a place. */
export function deepest(x: number): number {
  if (past(x)) return Math.min(underWall(x), PILE.sides * Math.max(0, 1 - (past(x) / (EDGE * PILE.column)) ** 1.5));
  const out = Math.min(1, Math.max(0, (Math.abs((x / PLAY.width) * 2 - 1) - 0.3) / 0.7));
  return PILE.middle + (PILE.sides - PILE.middle) * out * out * (3 - 2 * out);
}

/** Where a shard at `x` lies: `lane` is 0 for the back of the pile, along its top, and 1 for its front edge. */
export const surface = (depth: number, lane: number): number => FLOOR - depth * (1 - lane) + PILE.front * lane;

/** The heap of glass to spend, on the floor against the back wall, just left of the furnace. It grows to the left. */
export const HEAP = {
  /** Where it ends on the right, and where the floor meets the wall. */
  right: 2335, foot: 1106,
  /** How tall and how long it would be with all the glass there is, how far it comes out over the floor, and how far along from the right it is tallest. */
  tallest: 270, longest: 740, front: 44, peak: 0.42,
  /** It takes this much glass to make it half as big as that. */
  half: 250,
  /** It is painted as this many shards when it is at its biggest. */
  shards: 800,
} as const;
/** What the heap is painted on, in play units. */
export const HEAP_BED = { left: 1560, width: 820, top: 800, height: 370 } as const;
