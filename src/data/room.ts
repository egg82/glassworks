/** The room's fixed sizes, in play units. y runs down from the top of the play area. */
export const PLAY = { width: 2460, height: 1383 } as const;
/** How much of each side wall is always in view. */
export const SIDES_SHOWN = 200;
/** Ropes hang from here. */
export const BEAM = 50;
/** Where glass lands. The pile is only drawn, so this never moves. */
export const FLOOR = PLAY.height - 40;
/** The hammer reaches up to here; above it the pointer is an ember. */
export const HAMMER_LINE = PLAY.height * 0.58;
/** The burners that count bolts, up the right wall above the furnace. */
export const BURNERS = { x: PLAY.width + 118, lowest: 790, apart: 104 } as const;
/** The round window in the back wall: its middle and its size. */
export const ROSE = { x: PLAY.width / 2, y: PLAY.height * 0.435, r: PLAY.height * 0.335 } as const;
