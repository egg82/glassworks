import { CABINET, CHAIR, DRESSER, type Piece } from './furniture.ts';
import { BRICKS, PANELLING, WHITEWASH, type Wall } from './walls.ts';

/** How a room looks: its walls, its piece of furniture, and the name of the new glass that brings it, as it hangs in a room. */
export interface Look { wall: Wall; piece: Piece; with: string | null }

/** The rooms of the house. Nothing brings the workshop, which is every room without new glass that has a look of its own. */
export const LOOKS = {
  workshop: { wall: BRICKS, piece: CHAIR, with: null },
  pantry: { wall: WHITEWASH, piece: DRESSER, with: 'china' },
  parlour: { wall: PANELLING, piece: CABINET, with: 'crystal' },
} satisfies Record<string, Look>;
export type LookName = keyof typeof LOOKS;

/** A change of look, in seconds: the lights go out, the room is painted again while it is black, in strips of which each has a frame, and they come back. The next glass waits before it starts down. */
export const CHANGE = { dims: 0.12, strips: 6, lights: 0.3, waits: 0.25 } as const;
