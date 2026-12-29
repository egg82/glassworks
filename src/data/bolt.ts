export const BOLT = {
  /** How near the pointer a rope or knot must be for a bolt to take it. */
  near: 40,
  /** The same for the first thing a piercing bolt takes. */
  nearPiercing: 60,
  /** The shortest and longest flight, in seconds. A flight of `far` units or more takes the longest. */
  seconds: [0.08, 0.12],
  far: 2800,
  /** The foot of the furnace mouth, where every bolt starts. */
  from: [2560, 1180],
} as const;

/** The drawn stroke that `?streak` puts in place of the bolt. It parts a knot as near as a bolt would take one. */
export const STREAK = {
  /** How much further it goes from the first thing it burns. */
  carries: 250,
} as const;

/** Heat is counted in burners, and a bolt or a stroke costs one. They relight with time only. */
export const HEAT = {
  /** A break this many seconds or fewer after the last one carries on its chain. */
  chainWithin: 1,
} as const;
