import { LIKE_GOLD } from '../../data/gilded.ts';
import { GLASS, type KindName } from '../../data/glass.ts';
import { pick, shuffled } from '../random.ts';
import type { Glass, World } from '../world.ts';

/** Ordinary thin and middle glass that hangs by its own neck and is one piece. */
export function mayBeGilded(kind: KindName): boolean {
  const { class: size, part, placed, alike, holds, arm, oil, after, notGlass } = GLASS[kind];
  return size !== 'thick' && !part && !placed && !alike && !holds && !arm && !oil && !after && !notGlass;
}

/** Teacups and crystal, which take gold where nothing ordinary hangs. */
const orElse = (kind: KindName): boolean => !GLASS[kind].part && (!!GLASS[kind].painted || !!GLASS[kind].rings);
/** The pieces that gold suits, without what has some: the ordinary ones, and the others. */
function takeGold(glass: readonly Glass[]): [usual: Glass[], others: Glass[]] {
  const bare = glass.filter(g => g.piece === g.id && !g.rockets && !g.gilded);
  return [bare.filter(g => mayBeGilded(g.kind)), bare.filter(g => orElse(g.kind))];
}

/** A gilded piece that pays for it gilds one that still hangs, unless its own gold came in this way. */
export function gildOn({ glass, kit, dice, events }: World, from: Glass): void {
  if (!kit.gildsOn || from.gilded !== 'bright' || from.gildedLate) return;
  const [usual, others] = takeGold(glass.filter(g => !g.free && !g.going && !g.cracked)), may = usual.length ? usual : others;
  if (!may.length) return;
  const to = Object.assign(pick(dice, may), { gilded: 'bright' as const, gildedLate: true as const });
  events.push({ type: 'gilded', from, to });
}

/** Gives some of the pieces that pay a gold rim. It has dice of its own, so the rest of the room is as it would be without it. */
export function placeGilded({ glass, kit }: World, seed: number): void {
  const dice = { state: (seed ^ 0x601d1e5) >>> 0 }, like = (g: Glass) => +LIKE_GOLD.includes(g.hue), [usual, others] = takeGold(glass).map(all => shuffled(dice, all)) as [Glass[], Glass[]];
  for (const g of [...usual.sort((a, b) => like(a) - like(b)), ...others].slice(0, kit.gilded)) g.gilded = 'bright';
}
