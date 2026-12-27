export type Rgb = readonly [number, number, number];
/** x and y in play units; z toward the player, with the glass at 0 and the back wall behind it. */
export type Place3 = readonly [number, number, number];

/** A light: where it is, its colour, how strong it is, and how far off it has fallen to half. */
export interface Light { at: Place3; tint: Rgb; strength: number; reach: number }

export const WALL_Z = -170;
export const PIER_Z = -30;

/** The high window, in the left pier. Its light never changes. */
export const WINDOW = { x: -100, top: 86, bottom: 356, halfWidth: 46 } as const;
export const DAYLIGHT: Light = { at: [-60, 170, 420], tint: [0.62, 0.76, 1], strength: 2.3, reach: 1500 };

/** The furnace mouth, an arch in the foot of the right pier. */
export const FURNACE = { x: 2560, foot: 1330, halfWidth: 80, height: 300 } as const;
export const FIRELIGHT: Light = { at: [FURNACE.x - 90, FURNACE.foot - 130, 170], tint: [1, 0.42, 0.12], strength: 5.5, reach: 620 };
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
