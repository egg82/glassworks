/** A tower of glasses on a tray that hangs on two ropes. Lengths are play units, times are seconds. */
export const TOWER = {
  /** How many glasses its lowest row has, and how far apart they stand. */
  lowest: 5, step: 82,
  /** The tray: where it hangs, what it weighs, how thick it is, how far it runs past the glass at each end, and how far in from there its ropes are tied. */
  y: 738, weight: 12, thick: 14, past: 26, tiedIn: 8,
  /** From this angle on, in radians, the glasses go one after the other, this far apart. */
  slips: 0.13, apart: 0.15,
  /** How soon a glass goes once one under it has gone. */
  follows: 0.14,
  /** How fast a glass out of a higher row sets off towards the low end, and how fast it turns. */
  topples: [150, 2.2],
  /** The thin glass on both sides: how far off, and how high its middle hangs. Pegs keep this clear of the tray. */
  off: 30, beside: [455, 555], clear: 60,
} as const;
