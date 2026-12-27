import { deepest, PILE } from '../data/pile.ts';
import { PLAY } from '../data/room.ts';

const COLUMNS = Math.ceil(PLAY.width / PILE.column) + 1;
const MOST = Float32Array.from({ length: COLUMNS }, (_, i) => deepest(Math.min(PLAY.width, i * PILE.column)));

/** How deep the pile is, column by column. */
export class Bed {
  readonly depths = new Float32Array(COLUMNS);

  at(x: number): number {
    const f = Math.max(0, Math.min(COLUMNS - 1.001, x / PILE.column)), i = Math.floor(f);
    return this.depths[i]! + (this.depths[i + 1]! - this.depths[i]!) * (f - i);
  }

  /** Glass of this area comes to lie around `x`. The nearer the pile is to its deepest, the less it grows. */
  add(x: number, area: number): void {
    const { depths } = this, middle = Math.round(x / PILE.column), reach = Math.ceil(Math.sqrt(area) / PILE.column) + 1;
    const all = (area * PILE.share) / PILE.column / (reach * reach);
    for (let i = Math.max(0, middle - reach); i <= Math.min(COLUMNS - 1, middle + reach); i++) {
      const more = all * Math.max(0, reach - Math.abs(i - middle));
      depths[i] = Math.min(MOST[i]!, depths[i]! + more * (1 - depths[i]! / MOST[i]!));
    }
    this.slump(Math.max(0, middle - reach), Math.min(COLUMNS - 1, middle + reach));
  }

  /** Steep sides slide down onto the columns beside them. */
  private slump(from: number, to: number): void {
    const { depths } = this;
    for (let turn = 0; turn < 4; turn++) {
      for (let i = Math.max(1, from - turn); i <= Math.min(COLUMNS - 1, to + 1 + turn); i++) {
        const step = depths[i]! - depths[i - 1]!, over = (Math.abs(step) - PILE.steepest) / 2;
        if (over <= 0) continue;
        const high = step > 0 ? i : i - 1, low = step > 0 ? i - 1 : i;
        depths[high] = depths[high]! - over;
        depths[low] = Math.min(MOST[low]!, depths[low]! + over);
      }
    }
  }
}
