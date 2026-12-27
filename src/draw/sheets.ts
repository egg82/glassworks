import { CrackSheet } from '../rules/breaking/sheet.ts';
import type { Glass } from '../rules/world.ts';

/** Keeps each cracked piece's pattern, adding hits as they come, so it is worked out once and not every frame. */
export class Sheets {
  private kept = new Map<number, { sheet: CrackSheet; marks: number }>();

  of(g: Glass): CrackSheet {
    let k = this.kept.get(g.id);
    if (!k) this.kept.set(g.id, (k = { sheet: new CrackSheet(g.kind, g.seed), marks: 0 }));
    while (k.marks < g.marks.length) k.sheet.hit(g.marks[k.marks++]!);
    return k.sheet;
  }
  forget(g: Glass): void { this.kept.delete(g.id); }
  clear(): void { this.kept.clear(); }
}
