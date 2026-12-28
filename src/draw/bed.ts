import { COLUMNS, deepest, EDGE, PILE } from '../data/pile.ts';

const ALL = COLUMNS + 2 * EDGE;
/** Where a column of `all` is, and where among them a place is. */
export const placeOf = (i: number): number => (i - EDGE) * PILE.column;
export const indexOf = (x: number): number => x / PILE.column + EDGE;

const MOST = Float32Array.from({ length: ALL }, (_, i) => deepest(placeOf(i)));

/** How deep the pile is, column by column. */
export class Bed {
  /** With what lies past the sides of the play area. */
  readonly all = new Float32Array(ALL);
  /** The same numbers, for the columns that hold worth. */
  readonly depths = this.all.subarray(EDGE, EDGE + COLUMNS);

  at(x: number): number {
    const f = Math.max(0, Math.min(ALL - 1.001, indexOf(x))), i = Math.floor(f);
    return this.all[i]! + (this.all[i + 1]! - this.all[i]!) * (f - i);
  }

  /** Makes it this full all along, from 0 to 1 for as deep as it gets. */
  fill(share: number): void { MOST.forEach((most, i) => { this.all[i] = most * share; }); }

  /** Glass of this area comes to lie around `x`. The nearer the pile is to its deepest, the less it grows. */
  add(x: number, area: number): void {
    const { all: depths } = this, middle = Math.round(indexOf(x)), reach = Math.ceil(Math.sqrt(area) / PILE.column) + 1;
    const share = (area * PILE.share) / PILE.column / (reach * reach);
    for (let i = Math.max(0, middle - reach); i <= Math.min(ALL - 1, middle + reach); i++) {
      const more = share * Math.max(0, reach - Math.abs(i - middle));
      if (MOST[i]) depths[i] = Math.min(MOST[i]!, depths[i]! + more * (1 - depths[i]! / MOST[i]!));
    }
    this.slump(Math.max(0, middle - reach), Math.min(ALL - 1, middle + reach));
  }

  /** Steep sides slide down onto the columns beside them. */
  private slump(from: number, to: number): void {
    const { all: depths } = this;
    for (let turn = 0; turn < 4; turn++) {
      for (let i = Math.max(1, from - turn); i <= Math.min(ALL - 1, to + 1 + turn); i++) {
        const step = depths[i]! - depths[i - 1]!, over = (Math.abs(step) - PILE.steepest) / 2;
        if (over <= 0) continue;
        const high = step > 0 ? i : i - 1, low = step > 0 ? i - 1 : i;
        depths[high] = depths[high]! - over;
        depths[low] = Math.min(MOST[low]!, depths[low]! + over);
      }
    }
  }
}
