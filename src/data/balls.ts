import { BOLT } from './bolt.ts';

/** A steel ball: small, heavy for its size, and fast. A step moves it less than half its own width, so it can't jump over glass. */
export const BALL = {
  r: 17,
  weight: 3,
  /** Units per second as it passes the pointer. */
  speed: 2400,
  /** It flies as if it came from here. */
  from: BOLT.from,
  /** Seconds before it reaches the pointer that it is thrown. Until then it is in front of the room, and meets only what it was thrown at. */
  comes: 0.125,
  /** Seconds between two throws at least. */
  between: 0.6,
  /** Seconds it is there for at most, and once it has met the floor. From then on it meets no glass, so nothing ever lies on one. */
  lasts: 3, lies: 0.7,
} as const;
/** How many of the jars hold balls. */
export const JARS_WITH_BALLS = 0.25;
