import { BED, COLUMNS, EDGE, HEAP, PILE, SWEEP, underWall } from '../data/pile.ts';
import { FURNACE } from '../data/light.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import { heapAt, heapOf, slumpAt, stays, type Push } from '../rules/paying/sweep.ts';
import type { World } from '../rules/world.ts';
import { indexOf, placeOf, type Bed } from './bed.ts';
import { Carried } from './carried.ts';
import type { Pile } from './pile.ts';
import { onSide } from './shaders/sides.ts';
import { faded, type Shard } from './shards.ts';
import type { Sparks } from './sparks.ts';
import type { Vessels } from './vessels.ts';

const { column } = PILE, { width } = PLAY;
/** Where the pile ends on the left and on the right, past the sides of the play area. */
const LEFT = BED.left, RIGHT = BED.left + BED.width;
/** The hand is drawn to stop here, before the sill, and the heap sinks as it gets there. */
const STOPS = width + 140;
/** A push from the left end has caught up with the hand after this far. */
const CATCHES_UP = 400;
/** Where the heap's back is drawn for a hand here, in a push from the left end. */
export const backFor = (at: number): number => at + LEFT * Math.max(0, 1 - at / CATCHES_UP);
/** How fast the heap that is drawn can get to where the hand is, in play units a second. */
const CATCHING = 2 * SWEEP.fastest;
/** How tall a heap that was let go still stands, as a share of its height. */
const SINKS = 0.65;
/** How much of the heap one painted shard fills, and the most painted in one go. */
const FILLED_BY = 220, AT_ONCE = 90;
/** Shards that roll down a heap at its longest. */
const ROLLING = 70;
/** A heap goes into the fire in this many seconds, however fast the hand was, and a full one is seen as this many shards. */
const POURS = 0.5, POURED = 170, FULL = 72000;
/** The least a heap is seen as. */
const FEWEST = 8;
/** A hand at the edge clears this far past it, so that no ragged glass is left there. */
const PAST = 40;
/** The furnace flares by how many shards go in a second, up to `most`, evened out over about twice `over` seconds. One counts `from` this far on its way, to make up for that. */
const FLARES = { most: 400, over: 0.09, from: 0.55 } as const;
/** How many shards unbroken glass counts as when it goes in. */
const WHOLE = 14;

/** The heap's back, at the hand: how high it stands there, and how steeply it rises. */
const BACK = { foot: 25, steep: 2.2 } as const;
/** A rolling shard is seen this faintly, so that it belongs to the dim heap under it. As `resting`, see `faded`. */
const FAINT = 0.4;

interface Roller { shard: Shard; along: number; pace: number; high: number }
interface Faller { shard: Shard; from: readonly [number, number]; to: readonly [number, number]; high: number; gone: number; lasts: number; fed: boolean }

const sum = (all: Iterable<number>): number => { let t = 0; for (const v of all) t += v; return t; };
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** The heap of glass in front of the hand, and what falls from it into the furnace. It shapes the pile, and tells nobody what it is worth. */
export class Heap {
  /** How much brighter the furnace burns for the glass that has just gone in, from 0 to 1. */
  flare = 0;
  readonly carried = new Carried();
  private bed: Bed;
  private pile: Pile;
  private profiles: WebGLTexture;
  private sparks: Sparks;
  /** How high the painted glass reaches in each column. */
  private filled = new Float32Array(COLUMNS + 2 * EDGE);
  /** Where the hand and the heap's front were when it was last drawn. */
  private was = { at: 0, front: 0 };
  /** The push that is drawn, until the heap has got as far as the hand did, and whether the hand has let go. */
  private push: Push | null = null;
  private left = false;
  /** How much glass lay past the left side of the play area when the push began there. The heap is drawn with it. */
  private beside = 0;
  /** Shards seen to go into the fire in this push. */
  private poured = 0;
  private slump: { from: Float32Array; to: Float32Array; lo: number; hi: number; part: number } | null = null;
  private rollers: Roller[] = [];
  /** Shards that lie in the pile by now, and fade over their likeness there. */
  private dimming: Shard[] = [];
  private fallers: Faller[] = [];
  /** Shards that have gone in since the last frame, and how many a second that is, evened out once and then again. */
  private fed = 0;
  private rate: [number, number] = [0, 0];

  constructor(bed: Bed, pile: Pile, profiles: WebGLTexture, sparks: Sparks) {
    this.bed = bed;
    this.pile = pile;
    this.profiles = profiles;
    this.sparks = sparks;
  }

  begin(push: Push): void {
    const { bed } = this, at = push.from ? push.at : LEFT;
    if (this.push) this.arrive(this.push);
    if (this.slump) this.sink(1);
    this.push = push;
    this.left = false;
    this.was = { at, front: at };
    this.beside = push.from ? 0 : sum(bed.all.subarray(0, EDGE)) * column;
    this.poured = 0;
    this.filled.set(bed.all);
    this.carried.begin(at);
  }

  /** Where the back of the heap is drawn, or null once no push is. */
  get back(): number | null { return this.push && this.was.at; }

  /** The hand has let go. What is left runs out flat once the heap has got there. */
  letGo(): void { this.left = true; }

  /** Draws the heap where the hand is, save that it catches up from the wall on the left, and takes its time to go into the fire. */
  private chase(push: Push, seconds: number, world: World): void {
    const { was, left } = this, edge = width - this.size(push).long, last = push.at < width ? push.at : STOPS;
    const to = left || push.from ? last : last - push.at + backFor(push.at), pours = was.at >= edge;
    const at = Math.min(to, was.at + (pours ? (STOPS - edge) / POURS : CATCHING) * seconds, pours ? RIGHT : edge);
    this.follow(push, at);
    const part = (at - edge) / (STOPS - edge);
    this.pour(push, part, seconds);
    this.carried.push(world, { at, front: this.was.front, part }, this.bed, seconds);
    if (left && at === to) this.arrive(push);
  }

  private arrive(push: Push): void {
    this.follow(push, push.at < width ? push.at : STOPS);
    this.push = null;
    this.carried.stay();
    this.settle(push);
  }

  private size(push: Push): { tall: number; long: number } { return heapOf(push.glass + this.beside); }

  private follow(push: Push, at: number): void {
    const { bed: { all }, filled, was } = this, { tall: full, long: whole } = this.size(push), read = push.next < COLUMNS ? (push.next - 1) * column : RIGHT;
    const from = push.from || LEFT, front = Math.max(at, Math.min(read, at + whole)), long = front < RIGHT ? front - at : whole;
    const edge = width - whole, tall = full * Math.sqrt(1 - Math.max(0, at - edge) / (STOPS - edge));
    const by = Math.round(at) - Math.round(was.at), moved = was.front + by, before = filled.slice(), ahead = all[Math.min(all.length - 1, Math.ceil(indexOf(front)) + 1)]!;
    if (at === was.at && front === was.front) return;
    for (let i = Math.ceil(indexOf(from)); i < all.length && placeOf(i) <= front; i++) {
      const x = placeOf(i), u = (x - at) / (long || 1);
      all[i] = x < at || at >= STOPS ? 0 : Math.min(underWall(x), Math.max(Math.min(tall * heapAt(u), BACK.foot + (x - at) * BACK.steep), ahead * u * u));
      filled[i] = Math.min(all[i]!, x < moved ? before[Math.max(0, Math.round(indexOf(x - by)))]! : before[i]!);
    }
    this.pile.plough(this.bed, { bare: push.from || LEFT - PAST, at: at < STOPS ? at : RIGHT + PAST, moved, by, end: front });
    this.fill(at, front, by * 0.12);
    this.roll(at, front - at, by);
    this.was = { at, front };
  }

  /** What hasn't gone into the fire runs out flat, down to the pile ahead of it. */
  private settle(push: Push): void {
    const { bed: { all }, was: { at, front } } = this, { tall, long } = this.size(push), left = push.glass * stays(push) + this.beside;
    this.pile.lay(this.rollers.map(r => r.shard), this.bed, this.profiles);
    this.dimming.push(...this.rollers.map(r => r.shard));
    this.rollers = [];
    if (push.at >= width || !left) return;
    const lo = Math.max(LEFT, at - HEAP.back), hi = Math.min(RIGHT, at + long * HEAP.runs), ahead = all[Math.min(all.length - 1, Math.ceil(indexOf(front)) + 1)]!;
    const shape = Array.from(all, (_, i) => (placeOf(i) >= lo && placeOf(i) <= hi ? slumpAt(push, placeOf(i)) : 0)), high = Math.min(tall * SINKS, left / (sum(shape) * column));
    const to = all.map((d, i) => {
      const x = placeOf(i), u = (x - at) / (front - at || 1);
      return Math.min(underWall(x), Math.max(u > 1 || x < push.from ? d : u > 0 ? ahead * u * u : 0, high * shape[i]!));
    });
    this.slump = { from: all.slice(), to, lo, hi, part: 0 };
  }

  private sink(by: number): void {
    const s = this.slump!, { all } = this.bed, part = (s.part = Math.min(1, s.part + by)), eased = 1 - (1 - part) ** 2;
    for (let i = Math.ceil(indexOf(s.lo)); i < all.length && placeOf(i) <= s.hi; i++) {
      all[i] = s.from[i]! + (s.to[i]! - s.from[i]!) * eased;
      this.filled[i] = Math.min(this.filled[i]!, all[i]!);
    }
    this.pile.plough(this.bed, { bare: s.lo, at: s.lo, moved: s.lo, by: 0, end: s.hi });
    this.fill(s.lo, s.hi, 0);
    if (part === 1) this.slump = null;
  }

  /** Paints glass wherever the heap has grown past what was painted there, and `more` of it anywhere near its top. */
  private fill(lo: number, hi: number, more: number): void {
    const { bed: { all: depths }, filled, pile } = this, first = Math.ceil(indexOf(lo)), last = Math.min(depths.length - 1, Math.floor(indexOf(hi)));
    const gaps: number[] = [], out: Shard[] = [];
    let all = 0;
    for (let i = first; i <= last; i++) gaps.push(all += Math.max(0, depths[i]! - filled[i]!) * column);
    const wanted = all / FILLED_BY, many = Math.min(AT_ONCE, Math.ceil(wanted)), enough = wanted ? Math.min(1, many / wanted) : 0;
    for (let n = 0; n < many; n++) {
      const at = Math.random() * all, i = first + gaps.findIndex(g => g >= at);
      this.paint(out, placeOf(i) + between(-8, 8), between(filled[i]!, depths[i]!));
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
    if (like && x > LEFT && x < RIGHT) out.push({ ...like, x, y: FLOOR - height + like.sunk * 0.8, turn: between(0, 6.3), tilt: between(-0.85, 0.85), axis: between(0, 6.3) });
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

  /** Glass tumbles off the heap into the furnace, until `part` of it has gone. */
  private pour(push: Push, part: number, seconds: number): void {
    const { was: { at, front } } = this, all = Math.max(FEWEST, POURED * Math.min(1, push.glass / FULL));
    for (; this.poured < Math.floor(all * Math.min(1, part)); this.poured++) {
      const shard = this.loose();
      if (!shard) return;
      const x = between(Math.max(at, STOPS - 260), Math.min(front, STOPS + 40)), from = [x, FLOOR - this.bed.at(x) * between(0.35, 1) - 10] as const;
      const to = onSide(1, FURNACE.far + between(-60, 60), FURNACE.foot - between(5, 110));
      this.fallers.push({ shard, from, to, high: between(5, 80), gone: -between(0, seconds), lasts: between(0.28, 0.5), fed: false });
    }
  }

  advance(seconds: number, world: World): void {
    if (this.push) this.chase(this.push, seconds, world);
    if (this.slump) this.sink(seconds / SWEEP.slumps);
    for (const s of this.dimming) s.resting += seconds;
    this.dimming = this.dimming.filter(s => faded(s) < 1);
    for (const to of this.carried.advance(seconds)) {
      this.sparks.embers(...to, 12, 260, -110, -230);
      this.fed += WHOLE;
    }
    this.fallers = this.fallers.filter(f => {
      const { shard: s, from, to } = f, u = Math.max(0, Math.min(1, (f.gone += seconds) / f.lasts));
      s.x = from[0] + (to[0] - from[0]) * u;
      s.y = from[1] + (to[1] - from[1]) * u - f.high * 4 * u * (1 - u);
      s.turn += s.spin * seconds * 9;
      s.tilt += s.tumble * seconds * 12;
      s.near = (1 - 0.4 * u) * Math.min(1, (1 - u) * 6);
      if (u >= FLARES.from && !f.fed) this.fed += Number(f.fed = true);
      if (u === 1) this.sparks.embers(...to, 1, 260, -110, -230);
      return u < 1;
    });
    this.burn(seconds);
  }

  /** The fire swells and sinks with what goes in, once and smoothly. */
  private burn(seconds: number): void {
    if (!seconds) return;
    const { rate } = this, share = 1 - Math.exp(-seconds / FLARES.over);
    rate[0] += (this.fed / seconds - rate[0]) * share;
    rate[1] += (rate[0] - rate[1]) * share;
    this.fed = 0;
    this.flare = rate[1] < 1 ? 0 : Math.min(1, Math.sqrt(rate[1] / FLARES.most));
  }

  draw(vessels: Vessels): void {
    for (const { shard } of this.rollers) vessels.shard(shard);
    for (const shard of this.dimming) vessels.shard(shard);
    for (const { shard, gone } of this.fallers) if (gone > 0) vessels.shard(shard);
  }
}
