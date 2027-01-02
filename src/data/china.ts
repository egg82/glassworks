/** Fine china. Lengths are play units, times are seconds. */
export const CHINA = {
  /** How many cups hang among the glass, where there are so many places for thin glass. */
  cups: 3,
  /** What stands on a board, from left to right, how far apart that is, and how far the board runs past it at each end. */
  on: ['chinaPlate', 'chinaCup', 'chinaPlate', 'chinaCup', 'chinaPlate'], between: 13, past: 26,
  /** Plates tied one under the other: how many, how far apart, which is far enough that they land in turn, and where the lowest's foot is. */
  stack: { many: 3, between: 175, foot: [735, 758] },
  /** Where the board hangs, what it weighs, how thick it is, and how far in from its ends its ropes are tied. */
  y: [300, 400], weight: 9, thick: 15, tiedIn: 10,
  /** From this angle on, in radians, what stands on it lets go one after the other, this far apart. */
  slips: 0.3, apart: 0.26,
  /** From this angle on the air slows its turning by this share a second, while anything stands on it: it leans over slowly enough to be watched. */
  leans: 0.06, calm: 40,
  /** No snowflakes hang nearer to its middle than this many times half its length. */
  swings: 1.5,
  /** The share of its weight that holds back what slides. */
  grip: 0.12,
} as const;
