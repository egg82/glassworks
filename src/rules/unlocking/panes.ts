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

/** Pays for a pane and sets it. What can't be set changes nothing. */
export const setPane = (kept: Saved, pane: Pane): Saved =>
  canSet(kept, pane) ? { ...kept, melted: kept.melted - pane.price, panes: [...kept.panes, pane.name] } : kept;

/** Takes down a trap that is set, or puts it back. */
export function turnTrap(kept: Saved, pane: Pane): Saved {
  if (!pane.trap || !isSet(kept, pane)) return kept;
  return { ...kept, off: isOff(kept, pane) ? kept.off.filter(name => name !== pane.name) : [...kept.off, pane.name] };
}

/** What a run is started with once these panes are set, and none of them is taken down. */
export const kitOf = (set: readonly Pane[]): Kit => set.reduce((kit, { changes }) => ({ ...kit, ...changes }), { ...START, panes: set.length });

export const kitFrom = (kept: Saved): Kit => ({ ...kitOf(PANES.filter(p => isSet(kept, p) && !isOff(kept, p))), panes: kept.panes.length });
