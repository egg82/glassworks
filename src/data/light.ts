export type Rgb = readonly [number, number, number];
/** x and y in play units; z toward the player, with the glass at 0 and the back wall behind it. */
export type Place3 = readonly [number, number, number];

/** A light: where it is, its colour, how strong it is, and how far off it has fallen to half. */
export interface Light { at: Place3; tint: Rgb; strength: number; reach: number }

export const WALL_Z = -170;
/** How far back the nearest part of the painted room is, for the light. */
export const NEAR_Z = -30;

/**
 * The side walls, seen at a slant: they meet the back wall between `top` and `foot`, and for every unit further out their top is `rises`
 * higher and their foot `falls` lower. `near` is how far from the back wall the player's eye is.
 */
export const SIDE = { top: 16, foot: 1106.4, rises: 0.64, falls: 0.9, near: 1415 } as const;

/** The high window in the left wall. `far` is from the back wall to its middle, along the side wall. Its light never changes. */
export const WINDOW = { far: 172, top: 130, bottom: 400, halfWidth: 56 } as const;
/** Moonlight goes this far across and down for each unit it goes towards the back wall. */
export const MOONBEAM = { across: 3.4, down: 4.4 } as const;
export const DAYLIGHT: Light = { at: [-60, 170, 420], tint: [0.62, 0.76, 1], strength: 2.3, reach: 1500 };

/** The furnace mouth, an arch in the foot of the right wall, placed as the window is. */
export const FURNACE = { far: 165, foot: 1100, halfWidth: 100, height: 270 } as const;
export const FIRELIGHT: Light = { at: [2470, 1200, 170], tint: [1, 0.42, 0.12], strength: 5.5, reach: 620 };
/** How far the furnace's light reaches when a dying flare throws it across the room. */
export const THROWN_REACH = 1350;

/** Flames that move: bolts, burning ropes, the pointer. */
export const MOST_FLAMES = 8;
export const FLAMELIGHT = { tint: [1, 0.5, 0.17], strength: 3.4, reach: 150, z: 62 } as const;

/** What reaches everywhere, so nothing is ever quite black. */
export const AIR: Rgb = [0.052, 0.062, 0.085];

/** The longest side of the picture, in pixels. More costs too much on a laptop's graphics card. */
export const MOST_PIXELS = 1760;
/** The back wall is lit at this share of the picture's size, which also sets it a little out of focus. */
export const ROOM_SCALE = 0.6;
