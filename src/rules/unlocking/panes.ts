import { HANGS, START, type Kit } from '../../data/kit.ts';
import { PANES, type Pane } from '../../data/panes.ts';
import { STEPS } from '../../data/prices.ts';
import type { Saved } from '../paying/saved.ts';
import { touches } from './places.ts';

export const isSet = (kept: Saved, pane: Pane): boolean => kept.panes.includes(pane.name);
export const isOff = (kept: Saved, pane: Pane): boolean => kept.off.includes(pane.name);

/** The pane can be set next, if there is glass enough: it is the middle one, or it touches one that is set. */
export const isNext = (kept: Saved, pane: Pane): boolean =>
  !pane.waits && !isSet(kept, pane) && (pane.ring === 0 || PANES.some(p => isSet(kept, p) && touches(p, pane)));

/** What a pane costs with this many set, whichever they are. The first has a price of its own. */
export const costOf = (set: number, { share }: Pane, steps = STEPS): number => (set ? Math.round((steps[Math.min(set, steps.length - 1)]! * share) / 5) * 5 : steps[0]!);
export const priceOf = (kept: Saved, pane: Pane): number => costOf(kept.panes.length, pane);

export const canSet = (kept: Saved, pane: Pane): boolean => isNext(kept, pane) && kept.melted >= priceOf(kept, pane);

/** It could be paid for if the glass on the floor were melted too. */
export const sweepPays = (kept: Saved, pane: Pane): boolean => isNext(kept, pane) && kept.melted + kept.floor >= priceOf(kept, pane);

/** Wears a pane, and takes off what was worn in its place. */
const wear = (kept: Saved, pane: Pane): Saved =>
  ({ ...kept, off: [...kept.off.filter(name => name !== pane.name), ...PANES.filter(p => p !== pane && pane.worn && p.worn === pane.worn && isSet(kept, p) && !isOff(kept, p)).map(p => p.name)] });

/** Pays for a pane and sets it, and wears it if it is worn. What can't be set changes nothing. */
export const setPane = (kept: Saved, pane: Pane): Saved =>
  canSet(kept, pane) ? wear({ ...kept, melted: kept.melted - priceOf(kept, pane), panes: [...kept.panes, pane.name], setAfter: { ...kept.setAfter, [pane.name]: kept.runs.length } }, pane) : kept;

/** A press on this pane changes what works: it is a trap, or could be worn in place of another. */
export const canTurn = (kept: Saved, pane: Pane): boolean => isSet(kept, pane) && (!!pane.trap || (!!pane.worn && isOff(kept, pane)));

/** Takes down a trap that is set, or puts it back, or wears a pane. */
export function turnPane(kept: Saved, pane: Pane): Saved {
  if (!canTurn(kept, pane)) return kept;
  if (pane.worn) return wear(kept, pane);
  return { ...kept, off: isOff(kept, pane) ? kept.off.filter(name => name !== pane.name) : [...kept.off, pane.name] };
}

const plus = (a: readonly [number, number], b: readonly [number, number]) => [a[0] + b[0], a[1] + b[1]] as const;

/** What a run is started with while these panes work, of all that are set. Of those that are worn, the last counts. */
export const kitOf = (work: readonly Pane[], panes = work.length): Kit => work.reduce<Kit>(
  (kit, { changes, hangsMore: more }) => ({ ...kit, ...changes, ...(more && { sets: plus(kit.sets, more.sets), pieces: plus(kit.pieces, more.pieces) }) }),
  { ...START, ...HANGS[Math.min(panes, HANGS.length - 1)]!, panes },
);

export const kitFrom = (kept: Saved): Kit => kitOf(PANES.filter(p => isSet(kept, p) && !isOff(kept, p)), kept.panes.length);
