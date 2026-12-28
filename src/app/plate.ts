import type { Pane } from '../data/panes.ts';
import type { Saved } from '../rules/paying/saved.ts';
import { isNext, isOff, isSet } from '../rules/unlocking/panes.ts';

const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;

/** The brass plate that says what a pane does, and the glass there is to spend. */
export class Plate {
  private plate = find('#plate');
  private purse = find('#purse');
  private name = find('#plate b');
  private line = find('#plate span');
  private price = find('#plate i');
  private shown = '';

  show(here: boolean, kept: Saved, pane: Pane | null): void {
    const state = `${here}|${kept.melted}|${kept.floor}|${kept.panes.length}|${kept.off.length}|${pane?.name}`;
    if (state === this.shown) return;
    this.shown = state;
    this.purse.hidden = !here;
    this.purse.textContent = `${Math.floor(kept.melted)} glass to spend${kept.floor >= 1 ? `, ${Math.floor(kept.floor)} on the floor` : ''}`;
    this.plate.hidden = !pane;
    if (!pane) return;
    const set = isSet(kept, pane), short = Math.ceil(pane.price - kept.melted);
    this.name.textContent = pane.name;
    this.price.textContent = !set ? `${pane.price} glass` : isOff(kept, pane) ? 'Taken down' : 'Set';
    this.line.textContent = `${pane.line}. ${set ? trapLine(kept, pane) : !isNext(kept, pane) ? before(pane) : short > 0 ? `${short} more to go.` : ''}`;
  }
}

const trapLine = (kept: Saved, pane: Pane): string => (!pane.trap ? '' : isOff(kept, pane) ? 'Press to put it back.' : 'Press to take it down.');
const before = ({ ring }: Pane): string => (ring === 1 ? 'Set the middle first.' : 'Set the pane beside it first.');
