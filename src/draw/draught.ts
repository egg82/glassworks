import { FURNACE } from '../data/light.ts';
import { PILE } from '../data/pile.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import type { World } from '../rules/world.ts';
import { indexOf, placeOf, type Bed } from './bed.ts';
import type { Broken } from './broken.ts';
import { Carried } from './carried.ts';
import { between, Drift, lasting, type Goal } from './drift.ts';
import { Heap, LEFT, RIGHT } from './heap.ts';
import type { Pile } from './pile.ts';
import { loose, Pour, STOPS } from './pour.ts';
import { onSide } from './shaders/sides.ts';
import type { Shard } from './shards.ts';
import type { Sparks } from './sparks.ts';
import type { Tails } from './tails.ts';
import type { Vessels } from './vessels.ts';

/** Seconds after a run until the fire breathes in. */
const WAITS = 0.5;
/**
 * From the breath on, in seconds for a floor with little on it: until the fire has dipped and is up again, when the pull runs along the
 * floor from the furnace to the far wall, from when on glass is taken out of the air too, and when the heap pours.
 */
const BREATH = { dips: 0.14, up: 0.32 } as const, FRONT = { from: 0.1, to: 0.56 } as const, LATE = 0.62, POURS = { from: 0.94, to: 1.2 } as const;
/** All of that takes up to this much longer for a floor with this much glass on it, as an area. */
const FULLER = { by: 0.15, at: 70000 } as const;
/** What falls into the fire falls this much faster than the rest goes. */
const FALLS = 1.3;
/** How high the breath lifts the pile. */
const STIRS = 9;
/** One loose shard stands for this much of the pile, but there are no fewer and no more of them than this. */
const SHARDS = { of: 170, fewest: 24, most: 330 } as const;
/** Glass this near to the furnace is part of the heap at once. Of the shards from there, this share goes ahead into the fire. */
const NEAR = STOPS - 620, AHEAD = 0.4;
/** Seconds in which the rest is drawn in while the next glass comes down, and once that has arrived. */
const HURRIES = { opening: 0.75, run: 0.3 } as const;
/** With reduced motion the pile fades in this many seconds. */
const FADES = 1.1;

/** The furnace draws in the broken glass after a run: the nearest first, into one heap in front of it, and then into the fire. Only for looks. */
export class Draught {
  readonly carried: Carried;
  private heap: Heap;
  private pour: Pour;
  private drift = new Drift();
  private bed: Bed;
  private pile: Pile;
  private broken: Broken;
  private tails: Tails;
  private calm: () => boolean;
  /** Seconds since the breath, or null while there is no pull. */
  private at: number | null = null;
  private front = RIGHT;
  /** How much slower and faster than usual it all goes. */
  private slower = 1;
  private faster = 1;
  /** How much of the pile a loose shard stands for, and how much has come loose that none does yet. */
  private each = 1;
  private owed = 0;
  /** How much of the run's glass has yet to burn before it is shown as glass to spend, from 1 to 0. It has all been paid for already. */
  held = 0;
  /** The room whose glass it takes, until the next one hangs. */
  private world: World | null = null;

  constructor(bed: Bed, pile: Pile, profiles: WebGLTexture, sparks: Sparks, broken: Broken, tails: Tails) {
    this.bed = bed;
    this.pile = pile;
    this.broken = broken;
    this.tails = tails;
    this.calm = sparks.calm;
    this.carried = new Carried(sparks.calm);
    this.heap = new Heap(bed, pile, profiles);
    this.pour = new Pour(pile, sparks);
  }

  /** Glass is about to go into the furnace, or on its way, so the door has to be open. */
  get on(): boolean { return this.at !== null; }
  /** How much brighter the furnace burns for the glass that has just gone in, from 0 to 1. */
  get flare(): number { return this.pour.flare; }

  /** The fire: down to -1 as it breathes in, and up to 1 while it draws. */
  get breath(): number {
    const { at } = this;
    if (at === null || at < 0) return 0;
    if (this.calm()) return Math.sin(Math.PI * Math.min(1, at / FADES));
    return at < BREATH.dips ? -Math.sin((Math.PI * at) / BREATH.dips) : Math.min(1, (at - BREATH.dips) / (BREATH.up - BREATH.dips)) * Math.max(0, Math.min(1, (POURS.to + 0.2 - at) * 5));
  }

  /** How much the heap glows from the fire, from 0 to 1. */
  get glows(): number { return this.at === null || this.calm() ? 0 : Math.max(0, Math.min(1, (this.at - FRONT.from) / (POURS.from - FRONT.from))) * Math.min(1, this.heap.glass / 20000); }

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
    if (this.at === null && this.lies) this.breathe();
    if (this.at !== null && this.at < 0) this.breathe();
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
    const left = (this.calm() ? FADES : POURS.to) - (this.at ?? Infinity);
    this.faster = Math.max(this.faster, (left * this.slower) / within);
  }

  private get lies(): boolean { return this.bed.all.some(d => d > 0) || this.broken.shards.all.some(s => s.resting > 0); }

  private breathe(): void {
    const all = this.bed.all.reduce((a, b) => a + b, 0) * PILE.column;
    this.at = 0;
    this.front = RIGHT;
    this.slower = 1 + FULLER.by * Math.min(1, all / FULLER.at);
    this.each = Math.max(all / SHARDS.most, Math.min(SHARDS.of, all / SHARDS.fewest), 1);
    this.owed = 0;
    this.heap.begin();
    this.pour.begin();
    if (!this.calm()) this.pile.jump(STIRS);
  }

  /** Seconds until the pull gets to a place, as it goes now. */
  private until = (x: number): number => Math.max(0, FRONT.from + ((FRONT.to - FRONT.from) * (RIGHT - x)) / (RIGHT - LEFT) - this.at!);

  advance(seconds: number): void {
    const { world } = this;
    if (this.at === null) {
      // glass can still come down once the door has shut
      if (world) this.carried.take(world, -Infinity);
      if (world && (this.lies || !this.carried.empty)) this.breathe();
    } else if (this.at < 0) {
      this.at += seconds;
      if (this.at >= 0) this.breathe();
    }
    const by = this.at === null || this.at < 0 ? 0 : (seconds * this.faster) / this.slower;
    if (by) {
      this.at! += by;
      if (this.calm()) this.fade(by);
      else this.pull(by);
    }
    this.pour.advance(by * FALLS || seconds, this.carried.advance(by, this.bed));
    if (this.at !== null && this.at > 0) this.held = Math.min(this.held, 1 - this.pour.gone);
    const over = this.calm() ? FADES : POURS.to;
    if (this.at !== null && this.at >= over && this.drift.empty && this.carried.empty && this.pour.empty) this.end();
  }

  private end(): void {
    if (this.calm()) this.heap.clear();
    this.pile.fade = 1;
    this.tails.pull(null, 0);
    this.at = null;
    this.held = 0;
  }

  /** With reduced motion the pile fades where it lies, and only the fire shows where it went. */
  private fade(by: number): void {
    const part = Math.min(1, this.at! / FADES);
    if (this.world) this.carried.take(this.world, -Infinity);
    if (part === 1) this.broken.shards.pull(-Infinity, true);
    this.pile.fade = 1 - part * part * (3 - 2 * part);
    this.pour.from(this.each * SHARDS.most, part, this.bed, by);
  }

  private pull(by: number): void {
    const at = this.at!, was = this.front, { heap, broken: { shards } } = this;
    const front = (this.front = RIGHT - (RIGHT - LEFT + 60) * Math.max(0, Math.min(1, (at - FRONT.from) / (FRONT.to - FRONT.from))));
    if (front < was) this.loosen(front, was);
    if (this.world) {
      this.carried.take(this.world, front);
      for (const s of shards.pull(front, at > LATE)) this.takes(s, 0);
    }
    this.tails.pull(front, by);
    const come = this.drift.advance(by, this.bed), part = Math.max(0, Math.min(1, (at - POURS.from) / (POURS.to - POURS.from))), landed: Shard[] = [];
    for (const { shard, goal, glass } of come) {
      if ('fire' in goal) this.pour.feed(goal.fire);
      else if (part < 1) {
        heap.glass += glass;
        landed.push(shard);
      }
    }
    if (front < RIGHT) heap.advance(by, front, part, landed);
    this.pour.from(heap.glass, part, this.bed, by);
  }

  /** The pile between these comes loose. */
  private loosen(from: number, to: number): void {
    const { bed: { all } } = this;
    for (let i = Math.max(0, Math.ceil(indexOf(from))); i < all.length && placeOf(i) < to; i++) {
      const x = placeOf(i), glass = all[i]! * PILE.column;
      if (x > NEAR) this.heap.glass += glass;
      for (this.owed += glass; this.owed >= this.each; this.owed -= this.each) {
        const shard = loose(this.pile);
        if (!shard) continue;
        shard.x = x + between(-6, 6);
        shard.y = FLOOR - all[i]! * between(0, 1) + between(0, PILE.front);
        this.drift.add(shard, this.goal(x, 0), x > NEAR ? 0 : this.each);
      }
    }
  }

  /** A shard that was still in the air, or had only just landed, goes along. */
  private takes(s: Shard, wait: number): void {
    Object.assign(s, { wait: 0, laid: false, resting: 0, nearing: 0, spin: between(-1, 1), tumble: between(0.5, 1) });
    this.drift.add(s, this.goal(s.x, wait), this.each / 2, wait);
  }

  /** What would come too late for the heap goes right into the fire, and so does some of the nearest. */
  private goal(x: number, wait: number): Goal {
    const late = this.at! + wait + lasting(x) * 1.15 > POURS.from + 0.1;
    if (late || (x > NEAR && Math.random() < AHEAD)) return { fire: onSide(1, FURNACE.far + between(-60, 60), FURNACE.foot - between(5, 110)) };
    return { x: Math.min(Math.max(x + 60, this.heap.somewhere()), PLAY.width + 100), up: between(0.4, 1) };
  }

  draw(vessels: Vessels): void {
    this.heap.draw(vessels);
    this.drift.draw(vessels);
    this.pour.draw(vessels);
  }
}
