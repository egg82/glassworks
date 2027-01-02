import { LIKE_GOLD } from '../../data/gilded.ts';
import { GLASS, type KindName } from '../../data/glass.ts';
import { shuffled } from '../random.ts';
import type { Glass, World } from '../world.ts';

/** Ordinary thin and middle glass that hangs by its own neck and is one piece. */
export function mayBeGilded(kind: KindName): boolean {
  const { class: size, part, placed, alike, holds, arm, oil, after, notGlass } = GLASS[kind];
  return size !== 'thick' && !part && !placed && !alike && !holds && !arm && !oil && !after && !notGlass;
}

/** Gives some of the pieces that pay a gold rim. It has dice of its own, so the rest of the room is as it would be without it. */
export function placeGilded({ glass, kit }: World, seed: number): void {
  const fit = shuffled({ state: (seed ^ 0x601d1e5) >>> 0 }, glass.filter(g => g.piece === g.id && mayBeGilded(g.kind) && !g.rockets)), like = (g: Glass) => +LIKE_GOLD.includes(g.hue);
  for (const g of fit.sort((a, b) => like(a) - like(b)).slice(0, kit.gilded)) g.gilded = 'bright';
}
