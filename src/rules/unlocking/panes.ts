import { START, type Kit } from '../../data/kit.ts';
import { PANES, type Pane } from '../../data/panes.ts';
import type { Saved } from '../paying/saved.ts';
import { touches } from './places.ts';

export const isSet = (kept: Saved, pane: Pane): boolean => kept.panes.includes(pane.name);
export const isOff = (kept: Saved, pane: Pane): boolean => kept.off.includes(pane.name);

/** The pane can be set next, if there is glass enough: it is the middle one, or it touches one that is set. */
export const isNext = (kept: Saved, pane: Pane): boolean =>
  !pane.waits && !isSet(kept, pane) && (pane.ring === 0 || PANES.some(p => isSet(kept, p) && touches(p, pane)));

export const canSet = (kept: Saved, pane: Pane): boolean => isNext(kept, pane) && kept.melted >= pane.price;

/** It could be paid for if the glass on the floor were melted too. */
export const sweepPays = (kept: Saved, pane: Pane): boolean => isNext(kept, pane) && kept.melted + kept.floor >= pane.price;

/** Wears a pane, and takes off what was worn in its place. */
const wear = (kept: Saved, pane: Pane): Saved =>
  ({ ...kept, off: [...kept.off.filter(name => name !== pane.name), ...PANES.filter(p => p !== pane && pane.worn && p.worn === pane.worn && isSet(kept, p) && !isOff(kept, p)).map(p => p.name)] });

/** Pays for a pane and sets it, and wears it if it is worn. What can't be set changes nothing. */
export const setPane = (kept: Saved, pane: Pane): Saved =>
  canSet(kept, pane) ? wear({ ...kept, melted: kept.melted - pane.price, panes: [...kept.panes, pane.name], setAfter: { ...kept.setAfter, [pane.name]: kept.runs.length } }, pane) : kept;

/** A press on this pane changes what works: it is a trap, or could be worn in place of another. */
export const canTurn = (kept: Saved, pane: Pane): boolean => isSet(kept, pane) && (!!pane.trap || (!!pane.worn && isOff(kept, pane)));

/** Takes down a trap that is set, or puts it back, or wears a pane. */
export function turnPane(kept: Saved, pane: Pane): Saved {
  if (!canTurn(kept, pane)) return kept;
  if (pane.worn) return wear(kept, pane);
  return { ...kept, off: isOff(kept, pane) ? kept.off.filter(name => name !== pane.name) : [...kept.off, pane.name] };
}

/** What a run is started with once these panes are set, and none of them is taken down. Of those that are worn, the last counts. */
export const kitOf = (set: readonly Pane[]): Kit => set.reduce((kit, { changes }) => ({ ...kit, ...changes }), { ...START, panes: set.length });

export const kitFrom = (kept: Saved): Kit => ({ ...kitOf(PANES.filter(p => isSet(kept, p) && !isOff(kept, p))), panes: kept.panes.length });
