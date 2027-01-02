import { CLEAR_GLASS } from './colours.ts';

/** A wide, shallow glass on a thin stem, full of something golden. It is only ever stacked. */
export const stacked = {
  coupe: { class: 'thin', weight: 0.8, toughness: 340, scale: 1, part: true, own: CLEAR_GLASS, liquid: { colour: [0.96, 0.72, 0.3], upTo: -29, clear: 0.6 }, profile: [[-42, 38], [-40, 39.5], [-34, 39], [-24, 34], [-15, 22], [-9, 9], [-5, 4.5], [0, 3.6], [24, 3.8], [32, 6], [37, 17], [40, 22], [42, 23]] },
} as const;
/** What stands in a laboratory's rack. */
const labware = { class: 'thin', weight: 0.8, toughness: 260, scale: 1, part: true, own: CLEAR_GLASS } as const;
export const flasks = {
  cone: { ...labware, liquid: { colour: [0.1, 0.5, 0.95], upTo: 8, clear: 0.2 }, profile: [[-56, 15], [-54, 16], [-50, 13], [-46, 11.5], [-26, 11.5], [-18, 15], [44, 43], [49, 44], [52, 40], [53, 0]] },
  smallCone: { ...labware, liquid: { colour: [0.95, 0.3, 0.12], upTo: 4, clear: 0.2 }, profile: [[-40, 13], [-38, 14], [-35, 11], [-31, 9.5], [-18, 9.5], [-12, 13], [30, 34], [34, 35], [37, 31], [38, 0]] },
  roundFlask: { ...labware, liquid: { colour: [0.25, 0.85, 0.25], upTo: 10, clear: 0.2 }, profile: [[-60, 13], [-58, 14], [-54, 11], [-50, 9.5], [-24, 9.5], [-18, 15], [-8, 29], [4, 37.5], [16, 40], [28, 37], [38, 29], [44, 20], [46, 0]] },
} as const;
