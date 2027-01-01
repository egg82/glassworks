import { GRAVITY } from '../../src/data/motion.ts';
import { FLOOR } from '../../src/data/room.ts';
import { burst } from '../../src/draw/flat/burst.ts';
import { seenAt, type Lie } from '../../src/draw/flat/lie.ts';
import type { Slab, Slabs } from '../../src/draw/flat/slabs.ts';
import type { Shards } from '../../src/draw/shards.ts';
import { areaOf, middleOf } from '../../src/rules/breaking/sheet.ts';
import { outlineOf, type Mesh } from '../../src/rules/breaking/mesh.ts';
import type { Point } from '../../src/rules/world.ts';

/** A plate whose lowest corner is this near the floor has landed: the frame's lower bar lies between them. */
const TOUCHES = 12;
const swing = (by: number) => (Math.random() - 0.5) * 2 * by;

/** A piece of the sheet, ready to be drawn. */
export interface Cut { slab: Slab; outline: Point[]; area: number; mesh: Mesh; cells: number[]; middle: Point }
/** A great piece of the sheet on its way down. */
export interface Plate extends Lie, Omit<Cut, 'middle'> {
  vx: number; vy: number; spin: number; tumble: number;
  /** Seconds until it comes loose. */
  wait: number;
}

/** A plate bigger than this is crushed only at its foot when it lands. The rest breaks into plates of about this size, which keep this share of its speed and land in turn. */
const GREAT = 13000, KEEPS = 0.4;
/** Parts a plate's cells into a number of pieces, each grown from a cell picked at random. */
function pieces(mesh: Mesh, cells: number[], many: number): number[][] {
  const mine = new Set(cells), owner = new Map<number, number>(), out: number[][] = [];
  while (out.length < many) {
    const i = cells[Math.floor(Math.random() * cells.length)]!;
    if (!owner.has(i)) { owner.set(i, out.length); out.push([]); }
  }
  for (const [i, whose] of owner) {
    out[whose]!.push(i);
    for (const k of mesh.cells[i]!.sides) {
      const s = mesh.sides[k]!, next = s.cells[0] === i ? s.cells[1] : s.cells[0];
      if (!s.cut && mine.has(next) && !owner.has(next)) owner.set(next, whose);
    }
  }
  return out;
}

export class Plates {
  all: Plate[] = [];
  /** Hears each plate that breaks. */
  broke: (p: Plate, x: number) => void = () => {};
  private slabs: Slabs;
  private shards: Shards;
  private hue: number;
  constructor(slabs: Slabs, shards: Shards, hue: number) { this.slabs = slabs; this.shards = shards; this.hue = hue; }

  cut(mesh: Mesh, cells: number[]): Cut | null {
    const outline = outlineOf(mesh, cells);
    return outline.length < 3 ? null : { slab: this.slabs.make(mesh, cells, () => 0), outline, area: areaOf(outline), mesh, cells, middle: middleOf(outline) };
  }

  /** Lets a piece of the sheet go just where it is seen now. */
  loosen(piece: Cut | null, sheet: Lie, moves: { vx: number; vy: number; w: number }, wait: number): void {
    // it can only take up an axis of its own while it still lies flat
    this.add(piece, sheet.tilt ? sheet : { ...sheet, axis: Math.random() * 0.8 - 0.4 }, moves, wait);
  }

  private add(piece: Cut | null, sheet: Lie, moves: { vx: number; vy: number; w: number }, wait: number): void {
    if (!piece) return;
    const [x, y] = seenAt(sheet, ...piece.middle);
    this.all.push({
      ...piece, x, y, turn: sheet.turn, axis: sheet.axis, tilt: sheet.tilt,
      vx: moves.vx - moves.w * (y - sheet.y) + swing(28), vy: moves.vy + moves.w * (x - sheet.x), spin: moves.w + swing(0.5), tumble: swing(1.6), wait,
    });
  }

  advance(dt: number): void {
    const landed: { p: Plate; low: Point }[] = [];
    this.all = this.all.filter(p => {
      if (p.wait > 0) { p.wait -= dt; return true; }
      p.vy += GRAVITY * 0.95 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt; p.tilt += p.tumble * dt;
      const low = p.outline.map(([x, y]) => seenAt(p, x, y)).reduce((a, b) => (b[1] > a[1] ? b : a));
      if (low[1] < FLOOR - TOUCHES) return true;
      landed.push({ p, low: [low[0], low[1]] });
      return false;
    });
    for (const { p, low } of landed) this.land(p, low);
  }

  private land(p: Plate, low: Point): void {
    const far = (i: number) => { const c = p.mesh.cells[i]!, [x, y] = seenAt(p, c.x, c.y); return Math.hypot(x - low[0], y - low[1]); };
    const crush = (outline: Point[]) => burst(this.shards, this.hue, p, [p.vx * 0.5, -p.vy * 0.1], outline, Math.max(260, Math.min(700, areaOf(outline) / 14)), [low[0], low[1] + 20], 200 + p.vy * 0.28, true);
    if (p.area < GREAT) crush(p.outline);
    else {
      const parts = pieces(p.mesh, p.cells, Math.max(2, Math.round(p.area / GREAT))), foot = p.cells.reduce((a, b) => (far(b) < far(a) ? b : a));
      for (const part of parts) if (part.includes(foot)) crush(outlineOf(p.mesh, part));
      else this.add(this.cut(p.mesh, part), p, { vx: p.vx, vy: p.vy * KEEPS, w: p.spin }, 0);
    }
    this.broke(p, low[0]);
    this.slabs.drop(p.slab);
  }

  clear(): void { for (const p of this.all) this.slabs.drop(p.slab); this.all = []; }
}
