import { COLOURS, UNDEALT } from '../data/colours.ts';
import { HEAP, HEAP_BED } from '../data/pile.ts';
import { between, pick, roll, type Dice } from '../rules/random.ts';
import type { Point } from '../rules/world.ts';
import type { Goal } from './drift.ts';
import { Batch, compile, into, target, use, type GL, type Program, type Target } from './gl.ts';
import { put } from './pile.ts';
import { GLASS_NAMES, SHARD_SIZES } from './shaders/glass.ts';
import { HEAP_FRAGMENT, HEAP_VERTEX, LAY_FRAGMENT, layVertex } from './shaders/pile.ts';
import { LIBRARY } from './shaders/library.ts';
import type { Shard } from './shards.ts';
import type { Vessels } from './vessels.ts';

/** How fast it grows and shrinks to its size, as a share a second. */
const GROWS = 16, SINKS = 8;
/** How bright it is during a run, so that it isn't taken for glass that can be hit, and about how many seconds the change takes. */
const IN_RUN = 0.4, CHANGES_IN = 0.3;
/** A price slides off as so many shards, all of them on their way within so many seconds. One takes this long. */
const SLIDES = { fewest: 24, most: 90, within: 0.14, lasts: [0.2, 0.32], to: 2450 } as const;
/** Each layer is this much of the heap at its biggest. */
const LAYER = 0.06;
/** This share of its shards lets light through, and this share has a glint. Two of the first few always have one, so that even a small heap stands off the wall. */
const CLEAR = 0.1, GLINTS = { share: 0.014, first: [5, 19] } as const;
/** The colours of so many shards are remembered. */
const REMEMBERS = 150;

/** A shard of the heap. `out` is how far out of it the shard sticks, from 0 to 1. For `lit` see LAY_FRAGMENT. */
interface Place extends Shard { out: number; lit: number }
interface Slider { shard: Shard; from: number; high: number; gone: number; lasts: number }

/** How big a heap of so much glass is, from 0 to 1. It always grows, but less and less. */
const shareOf = (glass: number): number => glass / (glass + HEAP.half);
const sizeOf = (share: number) => ({ tall: HEAP.tallest * Math.sqrt(share), long: HEAP.longest * Math.sqrt(share), front: HEAP.front * Math.sqrt(share) });

/** How far up it reaches at a place, and how far down over the floor. Both are 0 beside it. */
function reachAt(x: number, share: number): readonly [up: number, down: number] {
  const { tall, long, front } = sizeOf(share), along = (HEAP.right - x) / (long || 1), off = along < HEAP.peak ? 1 - along / HEAP.peak : (along - HEAP.peak) / (1 - HEAP.peak);
  return along < 0 || along > 1 ? [0, 0] : [tall * (1 - off ** 1.4) * (0.93 + 0.07 * Math.sin(x * 0.045)), front * Math.sqrt(1 - (along * 2 - 1) ** 2)];
}

/** A piece of broken glass like any on the heap. */
export function scrap(dice: Dice, hue: number): Shard {
  const corners = 3 + Math.floor(roll(dice) * 3), size = 15 + 30 * roll(dice) ** 1.6, flat = between(dice, 0.3, 0.8), first = roll(dice) * 6.3;
  const outline = Array.from({ length: corners }, (_, i) => first + ((i + between(dice, -0.3, 0.3)) * Math.PI * 2) / corners).map((a): Point => [Math.cos(a) * size, Math.sin(a) * size * flat]);
  return {
    glass: { id: Math.floor(roll(dice) * 9999), kind: 'brick', hue }, outline, middle: [0, 0], x: 0, y: 0, vx: 0, vy: 0, turn: between(dice, 0, 6.3), spin: between(dice, -1, 1), axis: between(dice, 0, 6.3),
    tilt: between(dice, -0.9, 0.9), tumble: between(dice, 0.5, 1), wait: 0, resting: 0, flown: 9, near: 0.8, nearing: 0, lane: 0, sunk: 0, lies: [0, 0], laid: false,
  };
}

/** The glass there is to spend, as a heap against the back wall. Its shards are kept from the innermost to the outermost, so that it grows and shrinks by whole shards. */
export class Heap {
  private places: Place[] = [];
  private dice: Dice = { state: 15984 };
  /** Colours of the glass that came last. Until any has come, it is a fair mix. */
  private hues: number[] = COLOURS.map((_, i) => i).filter(i => !UNDEALT.includes(i));
  /** The glass it is seen to be, or null before the first frame, and all that will be on it once what is on its way has come. */
  private shown: number | null = null;
  private whole = 0;
  private wanted = 0;
  /** How many of its shards are painted, and whether one of them has changed since. */
  private many = 0;
  private stale = false;
  private bright = 1;
  private sliders: Slider[] = [];
  /** How much brighter the furnace burns for the glass that has just gone in, from 0 to 1. */
  burns = 0;
  private bed: Target;
  private batch: Batch;
  private lay: Program;
  private light: Program;
  private nothing: WebGLVertexArrayObject;
  private profiles: WebGLTexture;
  private calm: () => boolean;
  private gl: GL;

  constructor(gl: GL, profiles: WebGLTexture, calm: () => boolean) {
    this.gl = gl;
    this.profiles = profiles;
    this.calm = calm;
    this.lay = compile(gl, LIBRARY, layVertex(HEAP_BED), LAY_FRAGMENT, GLASS_NAMES);
    this.light = compile(gl, LIBRARY, HEAP_VERTEX, HEAP_FRAGMENT);
    this.bed = target(gl, HEAP_BED.width, HEAP_BED.height, [gl.RGBA8, gl.RGBA8]);
    this.batch = new Batch(gl, SHARD_SIZES, HEAP.shards * 36);
    this.nothing = gl.createVertexArray();
    for (let i = 0; i < HEAP.shards; i++) this.places.push(this.placed(i));
  }

  /** A shard in the layer that the heap has grown by when it has so many. */
  private placed(i: number): Place {
    const { dice } = this, glints = (GLINTS.first as readonly number[]).includes(i) || roll(dice) < GLINTS.share, clear = roll(dice) < CLEAR, deep = roll(dice), share = (i + 1) / HEAP.shards, { long, tall, front } = sizeOf(share), shard = scrap(dice, pick(dice, this.hues));
    for (let tries = 0; tries < 400; tries++) {
      const x = HEAP.right - long * roll(dice), [up, down] = reachAt(x, share), [was, below] = reachAt(x, Math.max(0, share - LAYER)), y = between(dice, -tall, front);
      if (y < -up || y > down) continue;
      Object.assign(shard, { x, y: HEAP.foot + y });
      if (y < -was || y > below) break;
    }
    return { ...shard, out: glints ? 1 : clear ? 0.9 : deep * 0.9, lit: glints ? 1.5 : clear ? 1.25 : 0.12 + 0.8 * deep ** 1.5 };
  }

  /** Where the next piece comes down on it. */
  get top(): readonly [number, number] {
    const { tall, long } = sizeOf(shareOf(this.whole));
    return [HEAP.right - long * HEAP.peak, HEAP.foot - tall * 0.7];
  }

  /** A place on it, as it will be, for a shard to go to. */
  somewhere(): Goal {
    const slot = Math.floor(Math.random() ** 0.6 * Math.max(1, Math.round(HEAP.shards * shareOf(this.whole)))), { x, y } = this.places[slot]!;
    return { x, y, slot };
  }

  /** Glass of this colour has come down in that place. */
  land(slot: number, hue: number): void {
    this.places[slot]!.glass = { ...this.places[slot]!.glass, hue };
    this.stale ||= slot < this.many;
    this.hues = [...this.hues.slice(1 - REMEMBERS), hue];
  }

  /** `whole` is all the glass there is to spend, and `coming` how much of it is still on its way. */
  advance(seconds: number, whole: number, coming: number, inRun: boolean): void {
    const wanted = whole - coming, calm = this.calm();
    if (this.shown === null) this.shown = wanted;
    else if (wanted < this.wanted && !calm) this.spend(this.wanted, wanted);
    Object.assign(this, { whole, wanted });
    this.shown += (wanted - this.shown) * (1 - Math.exp(-seconds * (wanted > this.shown ? GROWS : SINKS)));
    if (Math.abs(wanted - this.shown) < 0.2) this.shown = wanted;
    this.bright += ((inRun ? IN_RUN : 1) - this.bright) * (calm ? 1 : 1 - Math.exp(-seconds / CHANGES_IN));
    this.burns *= Math.exp(-seconds * 5);
    this.slide(seconds);
  }

  /** So much of it goes into the fire, from the outside of the heap. */
  private spend(from: number, to: number): void {
    const last = Math.round(HEAP.shards * shareOf(from)), first = Math.round(HEAP.shards * shareOf(to)), many = Math.max(SLIDES.fewest, Math.min(SLIDES.most, last - first)), lowest = Math.max(0, Math.min(first, last - many * 2));
    for (let i = 0; i < many; i++) {
      const place = this.places[lowest + Math.floor(Math.random() * (last - lowest))]!;
      this.sliders.push({ shard: { ...place }, from: place.x, high: HEAP.foot - place.y, gone: -SLIDES.within * (i / many), lasts: SLIDES.lasts[0] + Math.random() * (SLIDES.lasts[1] - SLIDES.lasts[0]) });
    }
  }

  private slide(seconds: number): void {
    this.sliders = this.sliders.filter(d => {
      const { shard: s, from, high } = d, u = Math.max(0, Math.min(1, (d.gone += seconds) / d.lasts)), was = s.x, x = from + (SLIDES.to - from) * u ** 1.6;
      const slope = reachAt(x, shareOf(this.whole))[0] + 6;
      s.x = x;
      // down the slope, and out over the floor
      s.y = HEAP.foot - high - (slope - high) * Math.min(1, u * 2.5) + 26 * u - 14 * Math.abs(Math.sin(u * 9));
      s.turn += s.spin * (x - was) * 0.03;
      s.tilt += s.tumble * (x - was) * 0.03;
      if (u === 1) this.burns = Math.min(0.5, this.burns + 0.03);
      return u < 1;
    });
  }

  /** Paints it anew if it has changed. It leaves its own target bound. */
  paint(): void {
    const { gl, places } = this, many = Math.min(HEAP.shards, Math.ceil(HEAP.shards * shareOf(this.shown ?? 0)));
    if (many === this.many && !this.stale) return;
    this.many = many;
    this.stale = false;
    into(gl, this.bed);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const s of places.slice(0, many).sort((a, b) => a.out - b.out)) {
      put(this.batch, s, s.outline.map(([x, y]): Point => [x * 1.12, y * 1.12]), s.middle, s.x, s.y + 4, s.near, 1);
      put(this.batch, s, s.outline, s.middle, s.x, s.y, s.near, 0, s.lit);
    }
    this.batch.flush(this.lay, { F: this.profiles });
  }

  /** In the room it is part of what lies behind the glass. Between runs it is drawn once more, `sharp`. */
  draw(sharp: boolean): void {
    const { gl, bed, bright } = this, share = shareOf(this.shown ?? 0), { tall, long } = sizeOf(share), show = sharp ? Math.max(0, (bright - IN_RUN) / (1 - IN_RUN)) : 1;
    if (!this.many || !show) return;
    use(gl, this.light, { A: bed.textures[0]!, B: bed.textures[1]!, uSize: [tall, long], uDim: bright, uShow: show });
    gl.bindVertexArray(this.nothing);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  drawSliders(vessels: Vessels): void { for (const { shard, gone } of this.sliders) if (gone > 0) vessels.shard(shard); }
}
