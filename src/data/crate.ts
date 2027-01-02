/** A wooden crate of bottles on two ropes. */
export const CRATE = {
  /** Half its width and its height, and how thick its boards are. */
  half: 122, tall: 46, board: 8,
  /** How far apart the bottles stand in it, which is nearer than they are wide: every other one stands behind. */
  apart: 36,
  /** Where its middle hangs, and how far in from its ends the ropes are tied. */
  y: [330, 450], tiedIn: 12,
  /** How fast the bottles at its ends are sent outward and those in its middle, how much of its own speed along they keep, how fast up they hop, and how fast they turn at most. */
  out: [200, 940], keeps: 0.4, up: [250, 400], turns: 7,
  /** Burst nearer to the floor than this, its bottles can't be hurt but by the hammer for so many seconds. */
  low: 190, spared: 1,
} as const;
