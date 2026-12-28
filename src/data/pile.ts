import { FLOOR, PLAY } from './room.ts';

/** The broken glass on the floor. It is only drawn, and the rules never read this. */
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
export const BED = { width: PLAY.width, top: PLAY.height - 230, height: 230 } as const;

/** The deepest the pile gets at a place. */
export function deepest(x: number): number {
  const out = Math.min(1, Math.max(0, (Math.abs((x / PLAY.width) * 2 - 1) - 0.3) / 0.7));
  return PILE.middle + (PILE.sides - PILE.middle) * out * out * (3 - 2 * out);
}

/** Where a shard at `x` lies: `lane` is 0 for the back of the pile, along its top, and 1 for its front edge. */
export const surface = (depth: number, lane: number): number => FLOOR - depth * (1 - lane) + PILE.front * lane;
