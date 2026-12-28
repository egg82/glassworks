import { GLASS } from '../../data/glass.ts';
import { CLEARED_ADDS, WORTH } from '../../data/worth.ts';
import type { Glass, Run } from '../world.ts';

/** What a piece pays as it breaks. Only what was hung pays, so the chunks it leaves and the parts it sheds are worth nothing more. Of like parts, the `last` one pays. */
export function worthOf(g: Glass, last: boolean): number {
  const kind = GLASS[g.kind];
  return (kind.alike ? last : g.piece === g.id) ? kind.worth ?? WORTH[kind.class] : 0;
}

export const clearedAdds = (run: Run): number => Math.round(run.earned * CLEARED_ADDS);
