/** The pegs in the wall, in play units. */
export const PEGS = {
  r: 24,
  /** A room with places for fewer than this is hung again. */
  least: 3,
  /** How far they keep from hanging glass at rest, so that nothing swings into one, from each other, and from the walls. */
  clear: 26, apart: 260, fromWall: 90,
  /** How far below a piece one stands at least, and how far off its middle, as a share of its half width, away from the glass beside it. */
  below: 45, aside: 0.35,
  /** At least this far above the hammer's line, so that glass on its way down there is left to the hammer. */
  aboveLine: 60,
} as const;

/** What one does when glass touches it: how hard it hits glass right beside it, and the seconds until it can go off again. How far it reaches is in the kit. */
export const BANG = { hits: 450, rests: 0.5 } as const;
