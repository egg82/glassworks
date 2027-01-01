import type { Rgb } from './light.ts';

/** The colours glass comes in: what light keeps of itself on its way through, and the light a loose fleck gives off. */
export const COLOURS: readonly { glass: Rgb; fleck: Rgb }[] = [
  { glass: [0.78, 0.035, 0.06], fleck: [1, 0.2, 0.22] }, // ruby
  { glass: [0.93, 0.45, 0.04], fleck: [1, 0.62, 0.16] }, // amber
  { glass: [0.06, 0.58, 0.24], fleck: [0.22, 0.92, 0.5] }, // green
  { glass: [0.06, 0.17, 0.8], fleck: [0.3, 0.48, 1] }, // cobalt
  { glass: [0.46, 0.09, 0.74], fleck: [0.7, 0.34, 1] }, // violet
  { glass: [0.05, 0.62, 0.72], fleck: [0.2, 0.86, 0.96] }, // turquoise
  { glass: [0.93, 0.3, 0.55], fleck: [1, 0.44, 0.7] }, // rose
  { glass: [0.66, 0.8, 0.07], fleck: [0.8, 0.95, 0.22] }, // lime
  { glass: [0.33, 0.47, 0.22], fleck: [0.55, 0.72, 0.4] }, // bottle green
  { glass: [0.89, 0.81, 0.5], fleck: [1, 0.92, 0.64] }, // straw
  { glass: [0.5, 0.71, 0.74], fleck: [0.68, 0.88, 0.92] }, // pale sea blue
  { glass: [0.7, 0.75, 0.76], fleck: [0.86, 0.94, 1] }, // clear
  { glass: [0.38, 0.78, 0.46], fleck: [0.62, 0.98, 0.72] }, // soda green
  { glass: [0.92, 0.33, 0.19], fleck: [1, 0.55, 0.32] }, // lamp rose
];
/** Glass with no colour of its own, the pale green of a soda bottle and the rose of a lava lamp. No room is dealt these: they are for kinds with a colour of their `own`. */
export const CLEAR_GLASS = 11, SODA_GREEN = 12, LAMP_ROSE = 13;
/** What has next to no colour: straw, pale sea blue and clear. In a room with crystal only that is clear. */
export const PALE_GLASS: readonly number[] = [9, 10, CLEAR_GLASS];
export const UNDEALT: readonly number[] = [CLEAR_GLASS, SODA_GREEN, LAMP_ROSE];

/** The colour of the glass that stands inside glass of each colour, by number. Going in twice gives three colours, all different. */
export const COLOUR_INSIDE: readonly number[] = [5, 3, 6, 7, 1, 1, 5, 4, 1, 3, 0, 10, 11, 5];
