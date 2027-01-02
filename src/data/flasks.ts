/** A laboratory's rack of flasks on two ropes. Its weight is in its bottom shelf, and heights are counted up from there. Lengths are play units, times are seconds. */
export const FLASKS = {
  /** What stands on each shelf from left to right, from the top one down, and how high the shelf is. */
  shelves: [
    { up: 290, on: ['roundFlask', 'smallCone', 'cone', 'roundFlask'] },
    { up: 145, on: ['cone', 'roundFlask', 'smallCone', 'cone'] },
    { up: 0, on: ['smallCone', 'cone', 'roundFlask', 'smallCone'] },
  ],
  /** Where its bottom shelf hangs, half its width, what it weighs, and how thick the shelves are. */
  y: 738, half: 270, weight: 14, thick: 13,
  /** Its top rail, and how far in from the ends its ropes are tied there. The higher that is, the less it leans on one rope. */
  rail: 400, tiedIn: 12,
  /** The board at the closed end of a shelf: how high and how thick. */
  end: { tall: 98, thick: 26 },
  /** From this angle on, in radians, the flasks let go one after the other, this far apart. */
  slips: 0.16, apart: 0.2,
  /** The share of its turning that the air takes in a second. */
  calm: 30,
  /** The thin glass on both sides: how far off, and how high its middle hangs, above where the rack swings. Pegs keep this clear of the rack. */
  off: 30, beside: [285, 335], clear: 230,
} as const;
