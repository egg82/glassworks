import type { KindName } from './glass.ts';

/** Crystal: when one piece of it breaks it rings, and the ring breaks the others as it gets to them. In play units and seconds. */
export const CRYSTAL = {
  /** The fewest that a room with any has, and how fast the ring runs out. */
  fewest: 2, runs: 900,
  /** The fewest seconds from one piece of crystal breaking to the next. One that is hit sooner stays cracked for so long. */
  rests: 0.2,
  /** Thin glass that goes with a piece: at most so many, the nearest first, and how fast the short ring that breaks it runs out. How near it hangs is in the kit. */
  hum: { most: 3, runs: 700 },
  /** It hangs by thin glass rather than alone: every piece this near to its middle, up to so many, and every piece that hangs from it, make it count as that share further from the other crystal. */
  near: 300, most: 3, company: 1.5, carries: 0.5,
} as const;

/** What is hung as crystal in the place of plain glass of the same outline, so that it hangs as that did. */
export const AS_CRYSTAL: { readonly [kind in KindName]?: KindName } = { bulb: 'crystalBulb', flask: 'crystalFlask', wine: 'crystalWine', float: 'crystalFloat', bottle: 'crystalBottle' };
