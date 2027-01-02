import { SIDE } from './light.ts';

/** What a wall is made of: the number the room is painted with, and how much of the flames' light it loses, from 0 to 1, down to `above`. */
export interface Wall { stuff: number; dulls: number; above: number }

/** The pantry's tiles, in play units: how large one is, how many rows of them, how high the border over them is and the ledge on top. A whole number of tiles fits the back wall. */
export const PANTRY = { tile: 60, rows: 5, border: 30, ledge: 11 } as const;

/** The parlour's panelling, in play units: how wide a panel is from the middle of one stile to the next, a stile, how high the low panels, the rail over them and the skirting board are, and how wide the slope round a panel is. A whole number of panels fits the back wall. */
export const PARLOUR = { panel: 205, stile: 40, dado: 250, rail: 24, skirting: 52, bevel: 24 } as const;

/** The cellar's stones, in play units: how far apart they lie along a row, how high a row is, how much further the largest reaches than the smallest, which goes by squares, and how wide the mortar is on each side of a joint. */
export const CELLAR = { across: 124, high: 78, uneven: 5200, mortar: 5 } as const;

export const BRICKS: Wall = { stuff: 0, dulls: 0, above: 0 };
/** Burning ropes would make whitewash as light as the snowflakes before it. */
export const WHITEWASH: Wall = { stuff: 1, dulls: 0.6, above: SIDE.foot - PANTRY.rows * PANTRY.tile - PANTRY.border - PANTRY.ledge };
export const PANELLING: Wall = { stuff: 2, dulls: 0, above: 0 };
export const SOOT: Wall = { stuff: 3, dulls: 0, above: 0 };
export const FIELDSTONE: Wall = { stuff: 4, dulls: 0, above: 0 };
