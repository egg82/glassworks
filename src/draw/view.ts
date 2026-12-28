import { PLAY, SIDES_SHOWN } from '../data/room.ts';

/** How the room sits in the window: play units times `scale`, then moved by `x` and `y`, gives canvas pixels. */
export interface View { scale: number; x: number; y: number; width: number; height: number }

/** The play area and a strip of both side walls as large as they fit. What is left over shows more of the side walls, or more ceiling. */
export function viewFor(width: number, height: number): View {
  const scale = Math.min(width / (PLAY.width + 2 * SIDES_SHOWN), height / PLAY.height);
  return { scale, x: (width - PLAY.width * scale) / 2, y: height - PLAY.height * scale, width, height };
}
