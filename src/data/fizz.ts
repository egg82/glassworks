/** A bottle that goes off: the seconds it is off for, before the kit makes that longer, how fast it goes, how soon it gets there and what of gravity its foam carries, both as shares. */
export const FIZZ = {
  lasts: [1.7, 2.3], speed: 1500, gains: 12, carries: 0.9,
  /** How far off straight up it sets out, in radians, and the seconds that one out of a rack goes straight on for. */
  leaves: [0.3, 1.1], straight: 0.2,
  /** How sharply it may bend, in radians a second, and the seconds before it bends another way. Its foot goes first, and it wags by this much, so often a second. */
  bends: [3, 9], bendsFor: [0.14, 0.36], turns: 16, wags: 0.5, often: 5,
  /** In its last seconds it runs out. Nearer than this to the beam, a wall or the floor it turns back. */
  fades: 0.45, turnsBack: 12,
  /** How far apart the bottles hang at first and at least, and how much room one needs to each side. */
  apart: [700, 400, 0], clear: 8,
  /** The rack: which way each bottle in it sets out, in radians off straight up, how far apart they stand, and how far the board runs past them at each end. */
  rack: { out: [-0.9, 0, 0.9], between: 16, past: 20,
    /** Where its board hangs, what it weighs, how thick it is, and how high its posts are, which the ropes are tied to. */
    y: [300, 420], weight: 6, thick: 12, posts: 92 },
} as const;
