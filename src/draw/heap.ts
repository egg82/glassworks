import { BED, COLUMNS, EDGE, HEAP, PILE, underWall } from '../data/pile.ts';
import { FLOOR } from '../data/room.ts';
import { indexOf, placeOf, type Bed } from './bed.ts';
import { between } from './drift.ts';
import type { Pile } from './pile.ts';
import { loose, STOPS } from './pour.ts';
import type { Shard } from './shards.ts';
import type { Vessels } from './vessels.ts';

const { column } = PILE;
/** Where the pile ends on the left and on the right, past the sides of the play area. */
export const LEFT = BED.left, RIGHT = BED.left + BED.width;
/** The floor is cleared this far past where the glass was, so that nothing ragged is left there. */
const PAST = 40;
/** How much of the heap one painted shard fills, and the most painted in one go. */
const FILLED_BY = 190, AT_ONCE = 90;
/** Shards that roll over a heap at its longest. */
const ROLLING = 90;
/** A shard painted into the heap reaches no further behind its foot than this. */
const REACHES = 110;
/** A rolling shard is seen this faintly, so that it belongs to the heap under it. As `resting`, see `faded`. */
const FAINT = 0.44;
/** How fast the heap grows to what has come, as a share a second, and how fast its glass moves to the furnace while it gathers and while it pours. */
const GROWS = 16, MOVES = { gathers: 420, pours: 1500 } as const;

interface Roller { shard: Shard; along: number; pace: number; high: number }

const sum = (all: Iterable<number>): number => { let t = 0; for (const v of all) t += v; return t; };
/** How high the heap stands `u` of the way along it from the furnace, against its tallest. */
const heapAt = (u: number): number => (u > 1 ? 0 : Math.min(1, 0.7 + 2 * Math.max(0, u)) * (1 - Math.max(0, u) ** 1.8));
const SLICES = 60, WHOLE = sum(Array.from({ length: SLICES }, (_, i) => heapAt((i + 0.5) / SLICES)));

/** How tall and how long a heap of so much glass is. */
function heapOf(glass: number): { tall: number; long: number } {
  const full = (glass * HEAP.airy * SLICES) / WHOLE, tall = Math.min(HEAP.tallest, Math.sqrt(full * HEAP.steep));
  return { tall, long: tall ? Math.min(HEAP.longest, full / tall) : 0 };
}

/** The heap of glass that gathers in front of the furnace, painted into the pile. */
export class Heap {
  /** How much has come to it, as an area of the pile. */
  glass = 0;
  private shown = 0;
  private bed: Bed;
  private pile: Pile;
  private profiles: WebGLTexture;
  /** How high the painted glass reaches in each column. */
  private filled = new Float32Array(COLUMNS + 2 * EDGE);
  /** Where its foot was, and from where on the floor was clear, when it was last painted. */
  private was = { foot: STOPS, front: RIGHT };
  private rollers: Roller[] = [];

  constructor(bed: Bed, pile: Pile, profiles: WebGLTexture) {
    this.bed = bed;
    this.pile = pile;
    this.profiles = profiles;
  }

  begin(): void {
    this.glass = this.shown = 0;
    this.filled.set(this.bed.all);
    this.was = { foot: RIGHT, front: RIGHT };
  }

  /** A place for a shard to land. */
  somewhere(): number { return between(Math.min(this.was.foot, STOPS - 160), STOPS - 40); }

  /** Clears the floor from `front` on, save for the heap, of which `part` has gone into the fire. What has just `come` is painted where it is. */
  advance(seconds: number, front: number, part: number, come: Shard[]): void {
    const { bed: { all }, filled, was } = this;
    this.shown += (this.glass - this.shown) * (1 - Math.exp(-seconds * GROWS));
    const size = heapOf(this.shown), long = size.long * (1 - part) ** 0.7, tall = size.tall * Math.sqrt(1 - part);
    const foot = part < 1 ? Math.max(STOPS - long, front) : RIGHT + PAST, by = Math.round(seconds * (part ? MOVES.pours : MOVES.gathers)), before = filled.slice();
    for (let i = Math.max(0, Math.ceil(indexOf(front))); i < all.length; i++) {
      const x = placeOf(i);
      all[i] = x < foot ? 0 : Math.min(underWall(x), tall * heapAt((STOPS - x) / (long || 1)));
      filled[i] = x < foot ? 0 : Math.min(all[i]!, before[Math.max(0, Math.round(indexOf(x - by)))]!);
    }
    const clear = Math.min(foot, was.front + 2 * PAST);
    if (front < was.front && clear > front) this.pile.plough(this.bed, { bare: front, at: clear, moved: clear, by: 0, end: clear });
    this.pile.plough(this.bed, { bare: Math.max(front, Math.min(was.foot, foot) - REACHES), at: foot, moved: RIGHT + PAST, by, end: RIGHT + PAST });
    this.was = { foot, front };
    if (part < 1) this.fill(foot, STOPS + 60, by * 0.3, come);
    this.roll(foot, part < 1 ? long : 0, by);
  }

  /** Nothing is left anywhere. */
  clear(): void {
    this.bed.all.fill(0);
    this.rollers = [];
    this.pile.plough(this.bed, { bare: LEFT - PAST, at: RIGHT + PAST, moved: RIGHT + PAST, by: 0, end: RIGHT + PAST });
  }

  /** Paints glass wherever the heap has grown past what was painted there, and `more` of it anywhere near its top. */
  private fill(lo: number, hi: number, more: number, out: Shard[]): void {
    const { bed: { all: depths }, filled, pile } = this, first = Math.ceil(indexOf(lo)), last = Math.min(depths.length - 1, Math.floor(indexOf(hi)));
    const gaps: number[] = [];
    let all = 0;
    for (let i = first; i <= last; i++) gaps.push(all += Math.max(0, depths[i]! - filled[i]!) * column);
    const wanted = all / FILLED_BY, many = Math.min(AT_ONCE, Math.ceil(wanted)), enough = wanted ? Math.min(1, many / wanted) : 0;
    for (let n = 0; n < many; n++) {
      const at = Math.random() * all, i = first + gaps.findIndex(g => g >= at);
      this.paint(out, placeOf(i) + between(-8, 8), between(filled[i]!, depths[i]!));
    }
    for (let i = first; i <= last; i++) filled[i]! += Math.max(0, depths[i]! - filled[i]!) * enough;
    for (let n = this.shown > 1 ? more : 0; n > 0; n--) {
      const x = between(lo, hi);
      this.paint(out, x, this.bed.at(x) * between(0.3, 1));
    }
    pile.lay(out, this.bed, this.profiles);
  }

  private paint(out: Shard[], x: number, height: number): void {
    const like = this.pile.some();
    if (like && x > LEFT && x < RIGHT) out.push({ ...like, x, y: FLOOR - height + like.sunk * 0.8, turn: between(0, 6.3), tilt: between(-0.85, 0.85), axis: between(0, 6.3) });
  }

  /** Glass rolls up over the heap and on to the furnace. */
  private roll(foot: number, long: number, by: number): void {
    const many = Math.round((ROLLING * long) / HEAP.longest);
    while (this.rollers.length < many) {
      const shard = loose(this.pile);
      if (!shard) break;
      this.rollers.push({ shard, along: Math.random(), pace: between(0.8, 2.2), high: 1 - Math.random() ** 1.5 * 0.8 });
      Object.assign(shard, { laid: true, resting: FAINT });
    }
    this.rollers.length = Math.min(many, this.rollers.length);
    for (const r of this.rollers) {
      const { shard: s } = r;
      r.along += (by * r.pace) / (long || 1);
      if (r.along > 1) r.along = between(0, 0.3);
      s.x = foot + r.along * (STOPS - foot);
      s.y = FLOOR - this.bed.at(s.x) * r.high + s.sunk * 0.3;
      s.turn += s.spin * by * 0.03;
      s.tilt += s.tumble * by * 0.04;
      s.near = Math.min(1, 0.3 + r.along * 6, 0.3 + (1 - r.along) * 6);
    }
  }

  draw(vessels: Vessels): void { for (const { shard } of this.rollers) vessels.shard(shard); }
}
