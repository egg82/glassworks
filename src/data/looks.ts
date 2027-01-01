import { CHAIR, type Piece } from './furniture.ts';
import { BRICKS, type Wall } from './walls.ts';

/** How a room looks: its walls, its piece of furniture, and the name of the new glass that brings it, as it hangs in a room. */
export interface Look { wall: Wall; piece: Piece; with: string | null }

/** The rooms of the house. Nothing brings the workshop, which is every room without new glass that has a look of its own. */
export const LOOKS = {
  workshop: { wall: BRICKS, piece: CHAIR, with: null },
} satisfies Record<string, Look>;
export type LookName = keyof typeof LOOKS;
