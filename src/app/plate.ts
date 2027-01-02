import type { Pane } from '../data/panes.ts';
import type { Saved } from '../rules/paying/saved.ts';
import { hasRival, isNext, isOff, isWhole, partsOf, priceOf } from '../rules/unlocking/panes.ts';

const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;

/** The brass plate that says what a pane does, and the glass there is to spend. */
export class Plate {
  private plate = find('#plate');
  private name = find('#plate b');
  private line = find('#plate span');
  private price = find('#plate i');
  private shown = '';

  show(here: boolean, kept: Saved, pane: Pane | null): void {
    const state = `${here}|${kept.melted}|${kept.spent}|${kept.off.join()}|${pane?.name}`;
    if (state === this.shown) return;
    this.shown = state;
    this.plate.hidden = !pane;
    if (!pane) return;
    const filled = partsOf(kept, pane), whole = isWhole(kept, pane), short = Math.ceil(priceOf(kept, pane) - kept.melted), next = pane.parts[filled], had = pane.parts[filled - 1];
    this.name.textContent = pane.name;
    this.price.textContent = next?.waits ? '' : !whole ? `${priceOf(kept, pane)} glass` : isOff(kept, pane) ? (pane.trap ? 'Taken down' : 'Set, not worn') : hasRival(kept, pane) ? 'Worn' : 'Set';
    this.line.textContent = [`${pane.line}.`, next && `\nPart ${filled + 1} of ${pane.parts.length}: ${next.gives}.`, next && !next.waits && had && `${had.now}.`, next?.waits ? "It isn't in the game yet." : !whole && !isNext(kept, pane) ? before(pane) : !whole && short > 0 && `${short} more to go.`].filter(Boolean).join(' ');
  }
}

const before = ({ ring }: Pane): string => (ring === 1 ? 'Set the middle first.' : 'Set the pane beside it first.');
