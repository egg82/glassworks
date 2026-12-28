import { FURNACE } from './light.ts';

export const BOLT = {
  /** How near the pointer a rope or knot must be for a bolt to take it. */
  near: 40,
  /** The shortest and longest flight, in seconds. A flight of `far` units or more takes the longest. */
  seconds: [0.08, 0.12],
  far: 2800,
  /** The furnace mouth, where every bolt starts. */
  from: [FURNACE.x, FURNACE.foot - FURNACE.height / 2],
} as const;

/** The drawn stroke that `?streak` puts in place of the bolt. It parts a knot as near as a bolt would take one. */
export const STREAK = {
  /** How much further it goes from the first thing it burns. */
  carries: 250,
} as const;

/** Heat is counted in burners, and a bolt or a stroke costs one. */
export const HEAT = {
  burners: 5,
  /** Seconds for one burner to relight. */
  relight: 1.5,
  /** What broken glass gives back, by its class. */
  back: { thin: 0.25, middle: 0.25, thick: 0.75 },
  /** A break this many seconds or fewer after the last one carries on its chain. */
  chainWithin: 1,
  /** What each further break in a chain adds, up to this many times the piece's own amount. */
  chainAdds: 0.1,
  chainMost: 2,
} as const;
