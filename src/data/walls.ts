/** What a wall is made of: the number the room is painted with, and how much of the flames' light it loses, from 0 to 1. */
export interface Wall { stuff: number; dulls: number }

export const BRICKS: Wall = { stuff: 0, dulls: 0 };
