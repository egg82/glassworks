/** Glass snowflakes on fine wire, which go off at a touch. In play units and seconds. */
export const FLAKES = {
  /** They turn up once this many panes are set: for certain in the first room after that, and later in this share of the rooms. */
  after: 7, often: 1 / 2,
  /** How many wires, and the fewest that are worth hanging. How many flakes on one, and how far apart. */
  wires: 5, fewest: 3, on: [2, 3], step: 64,
  /** How far a wire keeps from the side of the glass it hangs beside, the closest tried first and the rest where pegs leave no room there, how far under that glass its first flake starts, and how low the last may hang. */
  beside: [9, 40, 80], under: 30, lowest: 795,
  /** How near a side wall a wire may hang. How far a flake keeps from glass that it doesn't hang under, since the air moves it. */
  fromWall: 70, clear: 30,
  /** How far a flake keeps from a peg, which doesn't move. */
  fromPeg: 16,
  /** How far wires keep from each other: the most, which is tried first, the least, and the step from one try to the next. */
  apart: [300, 120, 60],
  /** How quickly the air slows one that hangs, as a share per second. Far more than other glass: a long wire swings in time with the air, and would carry its flakes into what hangs beside it. */
  drag: 2,
  /** Their colour, as a place in the list of colours. */
  hue: 5,
  /** The bang: how far it reaches, how hard it hits glass right beside it, how near another flake goes off with it however weak it is by then, and the seconds from one to the next. */
  reach: 210, hits: 700, sets: 190, gap: 0.13,
  /** Seconds between those that go off by themselves once the rest is gone. */
  alone: 0.3,
} as const;
