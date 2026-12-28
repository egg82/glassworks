import { Sheets } from '../../src/draw/sheets.ts';
import { CrackSheet, type Piece } from '../../src/rules/breaking/sheet.ts';
import type { Glass } from '../../src/rules/world.ts';
import { REAL, RealSheet } from './real.ts';

/** Once a side has spent this long on cracks in a frame, the rest of its glass waits for the next one, as in the game. */
const ENOUGH_MS = 2;
interface Kept { sheet: CrackSheet | RealSheet; marks: number; pieces: Piece[] | null }

/** The game's store of crack sheets, except that some glass gets the real kind, and each side's time is kept. */
export class TwoWays extends Sheets {
  /** For our way and the real way: the most time cracks took in one frame, in milliseconds, and the pieces the last break left. */
  readonly worst = [0, 0];
  readonly left = [0, 0];
  private all = new Map<string, Kept>();
  private isReal: (g: Glass) => boolean;

  constructor(isReal: (g: Glass) => boolean) { super(); this.isReal = isReal; }

  private keep(g: Glass): Kept {
    const real = this.isReal(g) && !!REAL[g.kind], key = `${g.kind} ${g.seed} ${real}`;
    let k = this.all.get(key);
    if (!k) this.all.set(key, k = { sheet: real ? new RealSheet(g.kind, g.seed) : new CrackSheet(g.kind, g.seed), marks: 0, pieces: null });
    return k;
  }

  override of(g: Glass): CrackSheet { return this.keep(g).sheet as CrackSheet; }
  override pieces(g: Glass): Piece[] | null { return this.keep(g).pieces; }

  /** Works out new marks. Both sides are hit in the same step, so each side's time is counted by itself. */
  override work(glass: Glass[]): void {
    const spent = [0, 0];
    for (const g of glass) {
      const k = this.keep(g), side = Number(this.isReal(g)), began = performance.now();
      // neither side waits for the other, or one would always seem slower to crack
      if (k.marks === g.marks.length || spent[side]! > ENOUGH_MS) continue;
      for (; k.marks < g.marks.length; k.marks++) {
        const m = g.marks[k.marks]!;
        k.sheet.hit(m);
        if (m.shatters) this.left[side] = (k.pieces = k.sheet.pieces()).length;
      }
      spent[side]! += performance.now() - began;
    }
    spent.forEach((ms, i) => { this.worst[i] = Math.max(this.worst[i]!, ms); });
  }

  override forget(): void {}
  override clear(): void { this.all.clear(); }
}
