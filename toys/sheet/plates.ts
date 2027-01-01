import { GRAVITY } from '../../src/data/motion.ts';
import { FLOOR } from '../../src/data/room.ts';
import { bitsOf } from '../../src/draw/bits.ts';
import { type Look, type Shard, type Shards } from '../../src/draw/shards.ts';
import { areaOf, middleOf } from '../../src/rules/breaking/sheet.ts';
import { outlineOf, type Mesh } from '../../src/rules/breaking/mesh.ts';
import type { Point } from '../../src/rules/world.ts';
import type { Lie, Slab, Slabs } from './slabs.ts';

/** Bits are the game's own shards, cut from flat pressed glass. Its size there is 0.92, which `near` undoes. */
const KIND = 'brick', NEAR = 1 / 0.92, EYE = 420;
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

/** Where a place on the sheet is seen, for a piece that lies like this. The shaders do the same. */
export function seenAt(p: Lie, x: number, y: number): readonly [number, number, number] {
  const dx = x - p.middle[0], dy = y - p.middle[1], ax = Math.cos(p.axis), ay = Math.sin(p.axis), a = dx * ax + dy * ay, b = dy * ax - dx * ay;
  const over = b * Math.cos(p.tilt), nearer = 1 + (b * Math.sin(p.tilt)) / EYE, px = ax * a - ay * over, py = ay * a + ax * over, c = Math.cos(p.turn), s = Math.sin(p.turn);
  return [p.x + (px * c - py * s) * nearer, p.y + (px * s + py * c) * nearer, nearer];
}

/** A plate's bits are this small where it met the floor, against the usual, and grow by as much again every so far from there, up to a most. The break runs through it this fast. */
const GROWS = { from: 0.45, every: 110, most: 4 } as const, BREAKS = 3600;
function platesBits(outline: Point[], usual: number, lie: Lie, from: Point): Point[][] {
  return bitsOf(outline, usual * GROWS.most).flatMap(part => {
    const [x, y] = seenAt(lie, ...middleOf(part));
    return bitsOf(part, usual * Math.min(GROWS.most, GROWS.from + Math.hypot(x - from[0], y - from[1]) / GROWS.every));
  });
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

/** Bursts an outline of the sheet into bits of about the `usual` area, thrown from a place in the room as hard as `push`. A plate goes from there outward. */
export function burst(shards: Shards, hue: number, lie: Lie, moves: readonly [number, number], outline: Point[], usual: number, from: Point, push: number, plate = false): void {
  const glass: Look = { id: Math.floor(Math.random() * 1e4), kind: KIND, hue };
  for (const bit of plate ? platesBits(outline, usual, lie, from) : bitsOf(outline, usual)) {
    const middle = middleOf(bit), area = areaOf(bit), [x, y, nearer] = seenAt(lie, ...middle), dx = x - from[0], dy = y - from[1], d = Math.hypot(dx, dy) + 16;
    const f = push * (0.3 + Math.random() ** 2 * 1.3) * Math.min(1.7, Math.max(0.6, (usual / area) ** 0.4));
    const shard: Shard = {
      glass, outline: bit.map(([u, v]): Point => [(u - middle[0]), (v - middle[1])]), middle: [0, 0], x, y,
      vx: moves[0] + (dx / d) * f + swing(60), vy: moves[1] + (dy / d) * f - Math.random() * 0.35 * push,
      turn: lie.turn, spin: swing(6), axis: lie.axis, tilt: lie.tilt, tumble: swing(13), wait: plate ? d / BREAKS : 0, resting: 0, flown: 0, near: NEAR * nearer,
      nearing: Math.random() < 0.03 ? 1 + Math.random() * 1.6 : 0, lane: Math.random() ** 1.7, sunk: Math.min(24, Math.sqrt(area) * 0.5), lies: [0, 0], laid: false,
    };
    shards.all.push(shard);
  }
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
