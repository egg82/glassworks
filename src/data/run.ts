/** Seconds the furnace burns, which is the run's clock, and how many of the last it gutters. */
export const FIRE = { burns: 40, gutters: 8 } as const;
/** Where the fire has sunk to when the guttering begins, against 1 for a full one. Its height is the clock, so that falls further. */
export const FIRE_SINKS = { light: 0.6, height: 0.33 } as const;
/** Flares a second as the guttering starts and ends. Three a second or more could harm somebody. */
export const FLARES = { first: 0.8, last: 2.6 } as const;
/** Glass slower than this has settled. The run then waits this many seconds, and never longer than `most` after the fire is out. */
export const SETTLES = { below: 45, waits: 3.4, most: 8 } as const;
/** Seconds of a run in which it can't be stopped, so a double tap never ends one by accident. */
export const SAFE = 1;
