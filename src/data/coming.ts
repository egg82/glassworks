/** How the glass of a run comes in. Times are seconds from when it starts to fall, and the rest is in play units and seconds. */
export const COMES = {
  /** When the first load hangs, when the last does, and when something giant does. */
  first: 0.44, last: 0.68, giant: 0.78,
  /** How fast a load falls when its rope begins to hold it, over how long a stretch the rope slows it, and how fast it still is when the rope is at its end. */
  speed: 3000, slows: 170, ends: 420,
  /** The share of its last speed with which the rope throws it back up. Something giant hardly comes back. */
  back: 0.4, giantBack: 0.12,
  /** How far a load then swings to the side, in radians. */
  swings: 0.032, giantSwings: 0.01,
  /** How quickly its swing and its turning are slowed while nothing can be harmed, as shares per second, so that little is left after that. */
  calms: { swing: 2.2, turn: 12 },
  /** Loads nearer to each other than this from side to side fall together, as one would pass through the other. */
  beside: 10,
  /** Until then nothing can be harmed, and the pegs are in the wall. */
  spares: 1.15,
  /** How long the pegs take to come out at the end of that. */
  pegs: 0.2,
} as const;
