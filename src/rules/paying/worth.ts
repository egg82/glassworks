import { HELPING } from '../../data/helping.ts';
import { GILDED } from '../../data/gilded.ts';
import { GLASS } from '../../data/glass.ts';
import { CLEARED_ADDS, WORTH } from '../../data/worth.ts';
import type { Glass, World } from '../world.ts';

/** What is paid on top now that one more piece of the second helping is gone: its part, in whole numbers, of what all of it is worth more. */
function shareOf({ hung, smashed, helping }: World['run']): number {
  const { before } = helping!, upTo = (n: number) => Math.floor((n * HELPING.adds) / (hung - before));
  return upTo(smashed - before) - upTo(smashed - before - 1);
}

/** What a piece pays as it breaks. Only what was hung pays, so the chunks it leaves and the parts it sheds are worth nothing more. Of like parts, the `last` one pays. Bright gold makes it more. */
export function worthOf({ run }: World, g: Glass, last: boolean): number {
  const kind = GLASS[g.kind], more = last && run.helping && g.piece! >= run.helping.from ? shareOf(run) : 0;
  return more + ((kind.alike ? last : g.piece === g.id) ? (kind.worth ?? WORTH[kind.class]) * (g.gilded === 'bright' ? GILDED.pays : 1) : 0);
}

/** What clearing the room adds. Each load of glass has its own share, so more of it never takes away from the first. */
export const clearedAdds = ({ earned, helping }: World['run']): number => Math.round((earned - (helping?.paid ?? 0)) * CLEARED_ADDS);
