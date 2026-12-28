import { COLUMNS, HEAP, PILE, SWEEP } from '../data/pile.ts';
import { FURNACE } from '../data/light.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import { heapAt, heapOf, slumpAt, stays, type Push } from '../rules/paying/sweep.ts';
import type { Bed } from './bed.ts';
import type { Pile } from './pile.ts';
import { onSide } from './shaders/sides.ts';
import type { Shard } from './shards.ts';
import type { Vessels } from './vessels.ts';

const { column } = PILE, { width } = PLAY;
/** How tall a heap that was let go still stands, as a share of its height. */
const SINKS = 0.65;
/** How much of the heap one painted shard fills, and the most painted in one go. */
const FILLED_BY = 220, AT_ONCE = 90;
/** Shards that roll down a heap at its longest, and the most on their way into the fire. */
const ROLLING = 70, FALLING = 140;
/** One shard is seen to fall into the fire for this much of the pile. */
const FALLS_FOR = 350;
/** A hand at the edge clears this far past it, so that no ragged glass is left there. */
const PAST = 40;
/** What one shard adds to the furnace's flare, and how fast that dies down. */
const FLARES = 0.05, DIES = 2.2;

/** The heap's back, at the hand: how high it stands there, and how steeply it rises. */
const BACK = { foot: 25, steep: 2.2 } as const;
/** A rolling shard is seen this faintly, so that it belongs to the dim heap under it. As `resting`, see `faded`. */
const FAINT = 0.4;

interface Roller { shard: Shard; along: number; pace: number; high: number }
interface Faller { shard: Shard; from: readonly [number, number]; to: readonly [number, number]; high: number; gone: number; lasts: number }

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** The heap of glass in front of the hand, and what falls from it into the furnace. It shapes the pile, and tells nobody what it is worth. */
export class Heap {
  /** How much brighter the furnace burns for the glass that has just gone in, from 0 to 1. */
  flare = 0;
  private bed: Bed;
  private pile: Pile;
  private profiles: WebGLTexture;
  /** How high the painted glass reaches in each column. */
  private filled = new Float32Array(COLUMNS);
  /** Where the hand and the heap's front were when it was last drawn. */
  private was = { at: 0, front: 0 };
  /** How much of the pile has gone over the edge in this push. */
  private over = 0;
  private slump: { from: Float32Array; to: Float32Array; lo: number; hi: number; part: number } | null = null;
  private rollers: Roller[] = [];
  private fallers: Faller[] = [];

  constructor(bed: Bed, pile: Pile, profiles: WebGLTexture) {
    this.bed = bed;
    this.pile = pile;
    this.profiles = profiles;
  }

  begin({ at }: Push): void {
    if (this.slump) this.sink(1);
    this.was = { at, front: at };
    this.over = 0;
    this.filled.set(this.bed.depths);
  }

  /** The heap has moved to where the push now is. The push has read how deep the pile lay there before this. */
  follow(push: Push): void {
    const { bed: { depths }, filled, was } = this, { tall, long } = heapOf(push.glass), { from, at } = push, front = Math.min(width, at + long);
    const by = Math.round(at) - Math.round(was.at), moved = was.front + by, before = filled.slice(), ahead = depths[Math.min(COLUMNS - 1, Math.ceil(front / column) + 1)]!;
    if (!by && front === was.front) return;
    for (let i = Math.ceil(from / column); i < COLUMNS && i * column <= front; i++) {
      const x = i * column, u = (x - at) / (long || 1);
      depths[i] = x < at || at >= width ? 0 : Math.max(Math.min(tall * heapAt(u), BACK.foot + (x - at) * BACK.steep), ahead * u * u);
      filled[i] = Math.min(depths[i]!, x < moved ? before[Math.max(0, Math.round((x - by) / column))]! : before[i]!);
    }
    this.pile.plough(this.bed, { bare: from, at: at < width ? at : width + PAST, moved, by, end: front });
    this.fill(at, front, by * 0.12);
    this.roll(at, front - at, by);
    this.tip(push);
    this.was = { at, front };
  }

  /** The hand has let go, and what is left runs out flat. */
  letGo(push: Push): void {
    const { bed: { depths } } = this, { tall, long } = heapOf(push.glass), left = push.glass * stays(push);
    this.pile.lay(this.rollers.map(r => r.shard), this.bed, this.profiles);
    this.rollers = [];
    if (!left) return;
    const lo = Math.max(0, push.at - HEAP.back), hi = Math.min(width, push.at + long * HEAP.runs);
    const shape = Array.from(depths, (_, i) => (i * column >= lo && i * column <= hi ? slumpAt(push, i * column) : 0)), area = shape.reduce((a, b) => a + b, 0) * column;
    const high = Math.min(tall * SINKS, left / area);
    this.slump = { from: depths.slice(), to: depths.map((d, i) => Math.max(i * column > this.was.front || i * column < push.from ? d : 0, high * shape[i]!)), lo, hi, part: 0 };
  }

  private sink(by: number): void {
    const s = this.slump!, { depths } = this.bed, part = (s.part = Math.min(1, s.part + by)), eased = 1 - (1 - part) ** 2;
    for (let i = Math.ceil(s.lo / column); i < COLUMNS && i * column <= s.hi; i++) {
      depths[i] = s.from[i]! + (s.to[i]! - s.from[i]!) * eased;
      this.filled[i] = Math.min(this.filled[i]!, depths[i]!);
    }
    this.pile.plough(this.bed, { bare: s.lo, at: s.lo, moved: s.lo, by: 0, end: s.hi });
    this.fill(s.lo, s.hi, 0);
    if (part === 1) this.slump = null;
  }

  /** Paints glass wherever the heap has grown past what was painted there, and `more` of it anywhere near its top. */
  private fill(lo: number, hi: number, more: number): void {
    const { bed: { depths }, filled, pile } = this, first = Math.ceil(lo / column), last = Math.min(COLUMNS - 1, Math.floor(hi / column));
    const gaps: number[] = [], out: Shard[] = [];
    let all = 0;
    for (let i = first; i <= last; i++) gaps.push(all += Math.max(0, depths[i]! - filled[i]!) * column);
    const wanted = all / FILLED_BY, many = Math.min(AT_ONCE, Math.ceil(wanted)), enough = wanted ? Math.min(1, many / wanted) : 0;
    for (let n = 0; n < many; n++) {
      const at = Math.random() * all, i = first + gaps.findIndex(g => g >= at);
      this.paint(out, i * column + between(-8, 8), between(filled[i]!, depths[i]!));
    }
    for (let i = first; i <= last; i++) filled[i]! += Math.max(0, depths[i]! - filled[i]!) * enough;
    for (let n = Math.min(AT_ONCE, more); n > 0; n--) {
      const x = between(lo, hi);
      this.paint(out, x, this.bed.at(x) * between(0.3, 1));
    }
    pile.lay(out, this.bed, this.profiles);
  }

  private paint(out: Shard[], x: number, height: number): void {
    const like = this.pile.some();
    if (like && x > 0 && x < width) out.push({ ...like, x, y: FLOOR - height + like.sunk * 0.8, turn: between(0, 6.3), tilt: between(-0.85, 0.85), axis: between(0, 6.3) });
  }

  /** A shard of its own, to be moved about. */
  private loose(): Shard | null {
    const like = this.pile.some();
    return like && { ...like, turn: between(0, 6.3), tilt: between(0, 6.3), spin: between(-1, 1), tumble: between(0.5, 1), flown: 9, resting: 0, near: 1, laid: false };
  }

  /** Glass rolls over the top of the heap and down its front, as far as the heap moves. */
  private roll(at: number, long: number, by: number): void {
    const many = Math.round((ROLLING * long) / HEAP.longest);
    while (this.rollers.length < many) {
      const shard = this.loose();
      if (!shard) break;
      this.rollers.push({ shard, along: Math.random(), pace: between(0.4, 1.3), high: 1 - Math.random() ** 1.5 * 0.8 });
      Object.assign(shard, { laid: true, resting: FAINT });
    }
    this.rollers.length = Math.min(many, this.rollers.length);
    for (const r of this.rollers) {
      const { shard: s } = r;
      r.along += (by * r.pace) / (long || 1);
      if (r.along > 1) r.along = between(0, 0.3);
      s.x = at + r.along * long;
      s.y = FLOOR - this.bed.at(s.x) * r.high + s.sunk * 0.3;
      s.turn += s.spin * by * 0.03;
      s.tilt += s.tumble * by * 0.04;
      s.near = Math.min(1, 0.3 + r.along * 6, 0.3 + (1 - r.along) * 6);
    }
  }

  private tip(push: Push): void {
    const over = push.glass * (1 - stays(push)), many = Math.min(FALLING - this.fallers.length, Math.ceil((over - this.over) / FALLS_FOR));
    this.over = over;
    for (let i = 0; i < many; i++) {
      const shard = this.loose();
      if (!shard) return;
      const from = [width - between(0, 60), FLOOR - between(0, Math.max(60, heapOf(push.glass).tall * 0.8))] as const;
      this.fallers.push({ shard, from, to: onSide(1, FURNACE.far + between(-50, 50), FURNACE.foot - between(5, 70)), high: between(20, 130), gone: -between(0, 0.5), lasts: between(0.3, 0.5) });
    }
  }

  advance(seconds: number): void {
    if (this.slump) this.sink(seconds / SWEEP.slumps);
    this.flare *= Math.exp(-seconds * DIES);
    this.fallers = this.fallers.filter(f => {
      const { shard: s, from, to } = f, u = Math.max(0, Math.min(1, (f.gone += seconds) / f.lasts));
      s.x = from[0] + (to[0] - from[0]) * u;
      s.y = from[1] + (to[1] - from[1]) * u - f.high * 4 * u * (1 - u);
      s.turn += s.spin * seconds * 9;
      s.tilt += s.tumble * seconds * 12;
      s.near = 1 - 0.5 * u;
      if (u === 1) this.flare = Math.min(1, this.flare + FLARES);
      return u < 1;
    });
  }

  draw(vessels: Vessels): void {
    for (const { shard } of this.rollers) vessels.shard(shard);
    for (const { shard, gone } of this.fallers) if (gone > 0) vessels.shard(shard);
  }
}
