/** How the glass of a run comes in. Times are seconds from when it starts to fall, and the rest is in play units and seconds. */
export const COMES = {
  /** When the first load hangs, when the last does, and when something giant does. */
  first: 0.44, last: 0.68, giant: 0.78,
  /** How fast a load falls when its rope begins to hold it, over how long a stretch the rope slows it, and how fast it still is when the rope is at its end. */
  speed: 3000, slows: 170, ends: 420,
  /** The share of its last speed with which the rope throws it back up. Something giant hardly comes back. */
  back: 0.4, giantBack: 0.12,
  /** How far it then swings to the side, as a share of its own width. Snowflakes go off at a touch, so it is less in a room that has them. */
  swings: 1, giantSwings: 0.01, flakesSwing: 0.15,
  /** It never swings further than this share of the space beside it, so that it keeps clear of what swings there, and stays this much further off a peg, which doesn't swing. */
  space: 0.7, offPegs: 20,
  /** How quickly its swing is slowed, as a share per second, and for how long from when it starts to fall. How quickly its turning is, while nothing can be harmed. */
  calms: { swing: 1.2, lasts: 4, turn: 12 },
  /** Loads nearer to each other than this from side to side fall together, as one would pass through the other. */
  beside: 10,
  /** When all but the last swing is over, and it can be shot at. */
  caught: 0.85,
  /** Until then nothing can be harmed, and the pegs are in the wall. */
  spares: 1.3,
  /** How long the pegs take to come out at the end of that. */
  pegs: 0.2,
} as const;
