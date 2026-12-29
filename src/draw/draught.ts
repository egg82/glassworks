import { BED, PILE } from '../data/pile.ts';
import { FLOOR } from '../data/room.ts';
import type { Glass, World } from '../rules/world.ts';
import { indexOf, placeOf, type Bed } from './bed.ts';
import type { Broken } from './broken.ts';
import { Carried } from './carried.ts';
import { between, Drift } from './drift.ts';
import type { GL } from './gl.ts';
import { Heap, scrap } from './heap.ts';
import type { Pile } from './pile.ts';
import type { Shard } from './shards.ts';
import type { Tails } from './tails.ts';
import type { Vessels } from './vessels.ts';

/** Seconds after a run until the glass stirs. */
const WAITS = 0.5;
/** Seconds from then on for a floor with little on it: when the pull runs along the floor from the furnace to the far wall, and from when on glass is taken out of the air too. */
const FRONT = { from: 0.03, to: 0.36 } as const, LATE = 0.42;
/** All of that takes up to this much longer for a floor with this much glass on it, as an area. */
const FULLER = { by: 0.1, at: 70000 } as const;
/** How high the pile stirs. */
const STIRS = 9;
/** One loose shard stands for this much of the pile, but there are no fewer and no more of them than this. */
const SHARDS = { of: 170, fewest: 30, most: 330 } as const;
/** What comes down unbroken shatters into this many shards, which are on their way for so long. */
const SHATTERS = { into: 9, lasts: 0.16 } as const;
/** Seconds in which the rest is drawn in while the next glass comes down, and once that has arrived. */
const HURRIES = { opening: 0.75, run: 0.3 } as const;
/** All of it has gone to the heap after about this long, and with reduced motion the pile fades in the other. */
const TAKES = 1, FADES = 1.1;
/** Where the pile ends on the left and on the right, past the sides of the play area. */
const LEFT = BED.left, RIGHT = BED.left + BED.width;

/** After a run the broken glass goes to the heap by the furnace, the nearest first. Only for looks: it has all been paid for already. */
export class Draught {
  readonly carried: Carried;
  readonly heap: Heap;
  private drift = new Drift();
  private bed: Bed;
  private pile: Pile;
  private broken: Broken;
  private tails: Tails;
  private calm: () => boolean;
  /** Seconds since the glass stirred, or null while there is no pull. */
  private at: number | null = null;
  private front = RIGHT;
  /** How much slower and faster than usual it all goes. */
  private slower = 1;
  private faster = 1;
  /** How much of the pile a loose shard stands for, and how much has come loose that none does yet. */
  private each = 1;
  private owed = 0;
  /** How much glass goes to the heap in this pull, and how much of it has got there, as an area of the pile. */
  private all = 0;
  private come = 0;
  /** How much of the run's glass has yet to reach the heap, from 1 to 0. */
  held = 0;
  /** The room whose glass it takes, until the next one hangs. */
  private world: World | null = null;

  constructor(gl: GL, bed: Bed, pile: Pile, profiles: WebGLTexture, calm: () => boolean, broken: Broken, tails: Tails) {
    this.bed = bed;
    this.pile = pile;
    this.broken = broken;
    this.tails = tails;
    this.calm = calm;
    this.carried = new Carried(calm);
    this.heap = new Heap(gl, profiles, calm);
  }

  /** Glass is on its way or about to be, and the furnace door stands open until it has come to rest. */
  get on(): boolean { return this.at !== null; }

  /** The run in this room is over. */
  begin(world: World): void {
    this.world = world;
    this.at = -WAITS;
    this.faster = 1;
    this.held = 1;
  }

  /** The next room is about to hang. All that is left of this one is taken now, and drawn in while the next glass comes down. */
  leave(): void {
    const { world, broken: { shards } } = this;
    if (!world) return;
    if (this.at === null ? this.lies : this.at < 0) this.stir();
    if (this.at !== null && !this.calm()) {
      this.carried.take(world, -Infinity, this.until);
      for (const s of shards.pull(-Infinity, true)) this.takes(s, s.resting ? this.until(s.x) : 0);
    }
    this.world = null;
    this.held = 0;
    this.hurry(HURRIES.opening);
  }

  /** The next glass has arrived. */
  arrive(): void { this.hurry(HURRIES.run); }

  private hurry(within: number): void {
    const left = (this.calm() ? FADES : TAKES) - (this.at ?? Infinity);
    this.faster = Math.max(this.faster, (left * this.slower) / within);
  }

  private get lies(): boolean { return this.bed.all.some(d => d > 0) || this.broken.shards.all.some(s => s.resting > 0); }

  private stir(): void {
    this.all = this.bed.all.reduce((a, b) => a + b, 0) * PILE.column;
    this.at = this.come = this.owed = 0;
    this.front = RIGHT;
    this.slower = 1 + FULLER.by * Math.min(1, this.all / FULLER.at);
    this.each = Math.max(this.all / SHARDS.most, Math.min(SHARDS.of, this.all / SHARDS.fewest), 1);
    if (!this.calm()) this.pile.jump(STIRS);
  }

  /** Seconds until the pull gets to a place, as it goes now. */
  private until = (x: number): number => Math.max(0, FRONT.from + ((FRONT.to - FRONT.from) * (RIGHT - x)) / (RIGHT - LEFT) - this.at!);

  advance(seconds: number): void {
    const { world } = this;
    if (this.at === null) {
      // glass can still come down once the door has shut
      if (world) this.carried.take(world, -Infinity);
      if (world && (this.lies || !this.carried.empty)) this.stir();
    } else if (this.at < 0) {
      this.at += seconds;
      if (this.at >= 0) this.stir();
    }
    if (this.at === null || this.at < 0) return;
    const by = (seconds * this.faster) / this.slower;
    this.at += by;
    const landed = this.carried.advance(by, this.heap.top);
    if (this.calm()) this.fade();
    else this.pull(by, landed);
    if (this.at >= (this.calm() ? FADES : FRONT.to) && this.drift.empty && this.carried.empty) this.end();
  }

  private end(): void {
    if (this.calm()) this.pile.clear(this.bed, LEFT - 100, RIGHT);
    this.pile.fade = 1;
    this.tails.pull(null, 0);
    this.at = null;
    this.held = 0;
  }

  /** With reduced motion the pile fades where it lies, and the heap grows. */
  private fade(): void {
    const part = Math.min(1, this.at! / FADES), smooth = part * part * (3 - 2 * part);
    if (this.world) this.carried.take(this.world, -Infinity);
    if (part === 1) this.broken.shards.pull(-Infinity, true);
    this.pile.fade = 1 - smooth;
    this.held = Math.min(this.held, 1 - smooth);
  }

  private pull(by: number, landed: Glass[]): void {
    const at = this.at!, was = this.front, { shards } = this.broken;
    const front = (this.front = RIGHT - (RIGHT - LEFT + 100) * Math.max(0, Math.min(1, (at - FRONT.from) / (FRONT.to - FRONT.from))));
    if (front < was) {
      this.loosen(front, was);
      this.pile.clear(this.bed, front, was);
    }
    if (this.world) {
      this.carried.take(this.world, front);
      for (const s of shards.pull(front, at > LATE)) this.takes(s, 0);
    }
    this.tails.pull(front, by);
    for (const { shard, goal, glass } of this.drift.advance(by)) {
      this.heap.land(goal.slot, shard.glass.hue);
      this.come += glass;
    }
    landed.forEach(g => this.shatter(g));
    this.held = Math.min(this.held, Math.max(0, 1 - this.come / Math.max(1, this.all)));
  }

  /** The pile between these comes loose. */
  private loosen(from: number, to: number): void {
    const { bed: { all } } = this;
    for (let i = Math.max(0, Math.ceil(indexOf(from))); i < all.length && placeOf(i) < to; i++) {
      for (this.owed += all[i]! * PILE.column; this.owed >= this.each; this.owed -= this.each) {
        const like = this.pile.some();
        if (!like) continue;
        const shard: Shard = { ...like, turn: between(0, 6.3), tilt: between(0, 6.3), spin: between(-1, 1), tumble: between(0.5, 1), flown: 9, resting: 0, near: 1, laid: false };
        shard.x = placeOf(i) + between(-6, 6);
        shard.y = FLOOR - all[i]! * between(0, 1) + between(0, PILE.front);
        this.drift.add(shard, this.heap.somewhere(), this.each);
      }
    }
  }

  /** A shard that was still in the air, or had only just landed, goes along. */
  private takes(s: Shard, wait: number): void {
    Object.assign(s, { wait: 0, laid: false, resting: 0, nearing: 0, spin: between(-1, 1), tumble: between(0.5, 1) });
    this.drift.add(s, this.heap.somewhere(), this.each / 2, wait);
    this.all += this.each / 2;
  }

  /** What didn't break in the run breaks on the heap, and is worth nothing. */
  private shatter(g: Glass): void {
    const [x, y] = this.heap.top;
    for (let i = 0; i < SHATTERS.into; i++) {
      const shard = scrap({ state: Math.floor(Math.random() * 2 ** 31) }, g.hue);
      this.drift.add(Object.assign(shard, { x: x + between(-30, 30), y: y + between(-40, 10) }), this.heap.somewhere(), 0, 0, SHATTERS.lasts * between(0.7, 1.3));
    }
  }

  draw(vessels: Vessels): void {
    this.drift.draw(vessels);
    this.heap.drawSliders(vessels);
  }
}
