/** Fireworks: small rockets in a bottle, which go off once it breaks. In play units and seconds. */
export const ROCKETS = {
  /** The change of speed one forces on glass: thin and middle glass goes at once, thick glass cracks. And how fast it sets that swinging. */
  hits: 700, shoves: 90,
  /** They leave one after the other, this long apart, each this far round from the one before, give or take `strays`. */
  apart: [0.07, 0.2], fan: 0.3, strays: 0.12,
  /** How fast one leaves, how much faster it gets in a second, and its most. */
  leaves: 420, gains: 1700, most: 1500,
  /** How fast it can turn to where it is going, and how much faster in every second after: it wanders at first, and always gets there. */
  turns: 1.5, tightens: 16,
  /** It weaves: how far to each side of its way it heads, how often in a second, and how near to its goal it stops that. */
  weaves: 0.5, often: 2.6, steady: 260,
  /** Which of the nearest pieces that hang one may pick. */
  among: 9,
  /** How near glass it goes off. With nothing left to go for, it does so this far under the beam, or after so long wherever it is. */
  r: 12, under: 90, lasts: 3,
  /** The colours of their paper and of their stars, as places in the list of colours. */
  hues: [0, 1, 5, 6],
} as const;
