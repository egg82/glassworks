import { GRAVITY } from '../../src/data/motion.ts';
import { FLOOR } from '../../src/data/room.ts';
import { bitsOf } from '../../src/draw/bits.ts';
import { middleOf, type Look, type Shard, type Shards } from '../../src/draw/shards.ts';
import { areaOf } from '../../src/rules/breaking/sheet.ts';
import { outlineOf, type Mesh } from '../../src/rules/breaking/mesh.ts';
import type { Point } from '../../src/rules/world.ts';
import type { Lie, Slab, Slabs } from './slabs.ts';

/** Bits are the game's own shards, cut from flat pressed glass. Its size there is 0.92, which `near` undoes. */
const KIND = 'brick', NEAR = 1 / 0.92, EYE = 420;
const swing = (by: number) => (Math.random() - 0.5) * 2 * by;

/** A great piece of the sheet on its way down. */
export interface Plate extends Lie {
  slab: Slab; outline: Point[]; area: number; mesh: Mesh;
  vx: number; vy: number; spin: number; tumble: number;
  /** Seconds until it comes loose, and, once loose, until it bursts by itself. */
  wait: number; bursts: number;
}

/** Where a place on the sheet is seen, for a piece that lies like this. The shaders do the same. */
export function seenAt(p: Lie, x: number, y: number): readonly [number, number, number] {
  const dx = x - p.middle[0], dy = y - p.middle[1], ax = Math.cos(p.axis), ay = Math.sin(p.axis), a = dx * ax + dy * ay, b = dy * ax - dx * ay;
  const over = b * Math.cos(p.tilt), nearer = 1 + (b * Math.sin(p.tilt)) / EYE, px = ax * a - ay * over, py = ay * a + ax * over, c = Math.cos(p.turn), s = Math.sin(p.turn);
  return [p.x + (px * c - py * s) * nearer, p.y + (px * s + py * c) * nearer, nearer];
}

/** Bursts an outline of the sheet into bits of about the `usual` area, thrown from a place in the room as hard as `push`. */
export function burst(shards: Shards, hue: number, lie: Lie, moves: readonly [number, number], outline: Point[], usual: number, from: Point, push: number): void {
  const glass: Look = { id: Math.floor(Math.random() * 1e4), kind: KIND, hue };
  for (const bit of bitsOf(outline, usual)) {
    const middle = middleOf(bit), area = areaOf(bit), [x, y, nearer] = seenAt(lie, ...middle), dx = x - from[0], dy = y - from[1], d = Math.hypot(dx, dy) + 16;
    const f = push * (0.3 + Math.random() ** 2 * 1.3) * Math.min(1.7, Math.max(0.6, (usual / area) ** 0.4));
    const shard: Shard = {
      glass, outline: bit.map(([u, v]): Point => [(u - middle[0]), (v - middle[1])]), middle: [0, 0], x, y,
      vx: moves[0] + (dx / d) * f + swing(60), vy: moves[1] + (dy / d) * f - Math.random() * 0.35 * push,
      turn: lie.turn, spin: swing(6), axis: lie.axis, tilt: lie.tilt, tumble: swing(13), wait: 0, resting: 0, flown: 0, near: NEAR * nearer,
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

  /** Takes a group of cells off the sheet just where it is seen now. */
  loosen(mesh: Mesh, cells: number[], sheet: Lie, moves: { vx: number; vy: number; w: number }, wait: number, bursts = Infinity, push = 1): void {
    const outline = outlineOf(mesh, cells), area = areaOf(outline);
    if (outline.length < 3) return;
    const middle = middleOf(outline), [x, y] = seenAt(sheet, ...middle);
    this.all.push({
      slab: this.slabs.make(mesh, cells, () => 0), outline, area, mesh, middle, x, y, turn: sheet.turn, axis: Math.random() * 0.8 - 0.4, tilt: 0,
      vx: moves.vx - moves.w * (y - sheet.y) + swing(28) * push, vy: moves.vy + moves.w * (x - sheet.x), spin: moves.w + swing(0.5) * push, tumble: swing(1.6) * push, wait, bursts,
    });
  }

  advance(dt: number): void {
    this.all = this.all.filter(p => {
      if (p.wait > 0) { p.wait -= dt; return true; }
      p.vy += GRAVITY * 0.95 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt; p.tilt += p.tumble * dt; p.bursts -= dt;
      const low = p.outline.map(([x, y]) => seenAt(p, x, y)).reduce((a, b) => (b[1] > a[1] ? b : a));
      if (low[1] < FLOOR && p.bursts > 0) return true;
      const landed = low[1] >= FLOOR, usual = Math.max(260, Math.min(900, p.area / 14));
      burst(this.shards, this.hue, p, landed ? [p.vx * 0.5, -p.vy * 0.1] : [p.vx, p.vy], p.outline, usual, landed ? [low[0], low[1] + 20] : [p.x, p.y + 60], landed ? 200 + p.vy * 0.28 : 640);
      this.broke(p, low[0]);
      this.slabs.drop(p.slab);
      return false;
    });
  }

  clear(): void { for (const p of this.all) this.slabs.drop(p.slab); this.all = []; }
}
