import type { GlassClass } from './glass.ts';

/** What a hung piece is worth once it breaks. A kind can have a worth of its own. */
export const WORTH: Record<GlassClass, number> = { thin: 3, middle: 3, thick: 15 };
/** What clearing the room adds, as a share of what the run has earned. */
export const CLEARED_ADDS = 0.1;
