import { STRIPS } from '../data/breaking.ts';
import { GLASS, type KindName } from '../data/glass.ts';
import { CrackSheet, type Cracks, type Piece } from '../rules/breaking/sheet.ts';
import { StripSheet } from '../rules/breaking/strips.ts';
import type { Glass } from '../rules/world.ts';

/** Once a frame has spent this many milliseconds on cracks, the rest waits for the next one. */
const ENOUGH_MS = 2;

interface Kept { sheet: Cracks; marks: number; pieces: Piece[] | null }

const keyOf = (kind: KindName, seed: number) => `${kind} ${seed}`;
/** What a kind may leave behind. A part has the seed of the piece it came from, so its sheet can be made before the piece breaks. */
function partsOf(kind: KindName): readonly KindName[] {
  const { sheds, into = [] } = GLASS[kind];
  return sheds ? [sheds.leaves, sheds.off, ...into] : into;
}

/**
 * Every piece's cracks, each worked out once. Building a sheet and shattering it are slow, so they are done a job at a time:
 * sheets are built while the glass still hangs, and what is breaking goes first. The rules never wait for any of it.
 */
export class Sheets {
  private kept = new Map<string, Kept>();

  /** Its cracks so far, or nothing if its sheet isn't built yet. */
  of(g: Glass): Cracks | undefined {
    const k = this.find(g);
    if (k) this.crack(k, g);
    return k?.sheet;
  }

  private find = (g: Glass): Kept | undefined => this.kept.get(keyOf(g.kind, g.seed));

  /** What it broke into, or nothing until that has been worked out. */
  pieces(g: Glass): Piece[] | null { return this.find(g)?.pieces ?? null; }

  /** Does some of the work that is due, in the order the glass is given. */
  work(glass: Glass[]): void {
    const enough = performance.now() + ENOUGH_MS;
    for (const g of glass) {
      while (this.job(g)) if (performance.now() >= enough) return;
    }
    for (const g of glass) for (const kind of partsOf(g.kind)) {
      if (this.kept.has(keyOf(kind, g.seed))) continue;
      this.make(kind, g.seed);
      if (performance.now() >= enough) return;
    }
  }

  private make(kind: KindName, seed: number): void {
    const sheet = STRIPS[kind] ? new StripSheet(kind, seed) : new CrackSheet(kind, seed);
    this.kept.set(keyOf(kind, seed), { sheet, marks: 0, pieces: null });
  }

  /** Does the next slow thing for a piece. Returns false when there is none. */
  private job(g: Glass): boolean {
    const k = this.find(g);
    if (!k) {
      this.make(g.kind, g.seed);
      return true;
    }
    this.crack(k, g);
    const last = g.marks[k.marks];
    if (!last) return false;
    k.marks++;
    k.sheet.hit(last);
    k.pieces = k.sheet.pieces();
    return true;
  }

  /** Adds the hits that only crack it, which is quick. */
  private crack(k: Kept, g: Glass): void {
    for (let m = g.marks[k.marks]; m && !m.shatters; m = g.marks[++k.marks]) k.sheet.hit(m);
  }

  forget(g: Glass): void { this.kept.delete(keyOf(g.kind, g.seed)); }
  clear(): void { this.kept.clear(); }
}
