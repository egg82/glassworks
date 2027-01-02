import { START, type Kit } from '../../data/kit.ts';
import { FULL_AT, PANES, PARTS_COST, type Pane } from '../../data/panes.ts';
import { STEPS } from '../../data/prices.ts';
import { NEW_GAME, type Saved } from '../paying/saved.ts';
import { touches } from './places.ts';

/** How many of a pane's parts are filled. */
export const partsOf = (kept: Saved, pane: Pane): number => kept.parts[pane.name] ?? 0;
/** At least its first part is filled, so it works. */
export const isSet = (kept: Saved, pane: Pane): boolean => kept.panes.includes(pane.name);
export const isWhole = (kept: Saved, pane: Pane): boolean => partsOf(kept, pane) >= pane.parts.length;
export const isOff = (kept: Saved, pane: Pane): boolean => kept.off.includes(pane.name);

/** A part of the pane can be filled next, if there is glass enough: it is begun, or the middle one, or it touches one that is begun. */
export const isNext = (kept: Saved, pane: Pane): boolean =>
  !pane.waits && !isWhole(kept, pane) && !pane.parts[partsOf(kept, pane)]!.waits && (pane.ring === 0 || isSet(kept, pane) || PANES.some(p => isSet(kept, p) && touches(p, pane)));

/** What a whole pane would cost once this much glass has gone into the window. It climbs evenly from one of the steps to the next. */
function wholeAt(spent: number, steps: readonly number[]): number {
  let left = spent, i = 0;
  while (i < steps.length - 1 && left >= steps[i]!) left -= steps[i++]!;
  return i < steps.length - 1 ? steps[i]! + ((steps[i + 1]! - steps[i]!) * left) / steps[i]! : steps[i]!;
}

const ALL_PARTS = PARTS_COST.reduce((a, b) => a + b, 0);
/** What the next part of a pane costs, with so many of its parts filled and so much glass in the window. The very first has a price of its own. */
export const costOf = (spent: number, filled: number, { share }: Pane, steps = STEPS): number =>
  (spent ? Math.max(5, Math.round((wholeAt(spent, steps) * share * PARTS_COST[Math.min(filled, 2)]!) / ALL_PARTS / 5) * 5) : steps[0]!);
export const priceOf = (kept: Saved, pane: Pane): number => costOf(kept.spent, partsOf(kept, pane), pane);

export const canSet = (kept: Saved, pane: Pane): boolean => isNext(kept, pane) && kept.melted >= priceOf(kept, pane);

/** Wears a pane, and takes off what was worn in its place. */
const wear = (kept: Saved, pane: Pane): Saved =>
  ({ ...kept, off: [...kept.off.filter(name => name !== pane.name), ...PANES.filter(p => p !== pane && pane.worn && p.worn === pane.worn && isSet(kept, p) && !isOff(kept, p)).map(p => p.name)] });

/** Pays for the next part of a pane and fills it, puts it back up if it was taken down, and wears it if it is worn. What can't be filled changes nothing. */
export function setPane(kept: Saved, pane: Pane): Saved {
  if (!canSet(kept, pane)) return kept;
  const price = priceOf(kept, pane), { name } = pane, paid = { ...kept, melted: kept.melted - price, spent: kept.spent + price, parts: { ...kept.parts, [name]: partsOf(kept, pane) + 1 } };
  return wear(isSet(kept, pane) ? paid : { ...paid, panes: [...kept.panes, name], setAfter: { ...kept.setAfter, [name]: kept.runs.length } }, pane);
}

/** Another pane that is set could be worn in this one's place. */
export const hasRival = (kept: Saved, pane: Pane): boolean => !!pane.worn && PANES.some(p => p !== pane && p.worn === pane.worn && isSet(kept, p));

/** The pane has a sign at the window, which says whether it works. */
export const hasSign = (kept: Saved, pane: Pane): boolean => isSet(kept, pane) && (!!pane.trap || hasRival(kept, pane));

/** A press on the pane's sign changes what works: it is a trap, or could be worn in place of another. */
export const canTurn = (kept: Saved, pane: Pane): boolean => isSet(kept, pane) && (!!pane.trap || (!!pane.worn && isOff(kept, pane)));

/** Takes down a trap that is set, or puts it back, or wears a pane. */
export function turnPane(kept: Saved, pane: Pane): Saved {
  if (!canTurn(kept, pane)) return kept;
  if (pane.worn) return wear(kept, pane);
  return { ...kept, off: isOff(kept, pane) ? kept.off.filter(name => name !== pane.name) : [...kept.off, pane.name] };
}

/** A window with every pane whole, also in the parts that can't be bought yet. The showpieces come last, so that the first rooms show them. */
export const fullWindow = (told: readonly string[]): Saved => {
  const names = PANES.map(p => p.name), last = 'Showpieces';
  return { ...NEW_GAME, panes: [...names.filter(n => n !== last), last], parts: Object.fromEntries(PANES.map(p => [p.name, p.parts.length])), off: PANES.filter(p => p.worn).map(p => p.name).slice(0, -1), told };
};

/** What a run is started with while these panes work, each with its parts up to `filled`, of those that are `begun`. Each that is begun brings its colour. Of those that are worn, the last counts. */
export function kitOf(work: readonly Pane[], begun: readonly Pane[], filled: (p: Pane) => number): Kit {
  const parts = work.map(p => p.parts.slice(0, filled(p))), more = Math.max(0, Math.min(begun.length, FULL_AT) - 1) + parts.reduce((n, of) => n + (of.at(-1)?.hangsMore ?? 0), 0), [least, most] = START.pieces;
  return { ...START, panes: begun.length, colours: [...new Set([...START.colours, ...begun.map(p => p.hue)])], ...Object.assign({}, ...parts.flat().map(p => p.changes)), pieces: [least + more, most + more] };
}

export const kitFrom = (kept: Saved): Kit => kitOf(PANES.filter(p => isSet(kept, p) && !isOff(kept, p)), PANES.filter(p => isSet(kept, p)), p => partsOf(kept, p));
