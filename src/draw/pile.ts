import { GLASS, KIND_NAMES } from '../data/glass.ts';
import { BED, PILE } from '../data/pile.ts';
import { FLOOR } from '../data/room.ts';
import type { Point } from '../rules/world.ts';
import { indexOf, type Bed } from './bed.ts';
import { Batch, compile, FULL, into, pass, target, use, type GL, type Program, type Target } from './gl.ts';
import { GLASS_NAMES, SHARD_SIZES } from './shaders/glass.ts';
import { LIBRARY } from './shaders/library.ts';
import { CLEAR_FRAGMENT, LAY_FRAGMENT, layVertex, PILE_FRAGMENT, PILE_VERTEX } from './shaders/pile.ts';
import { areaOf } from '../rules/breaking/sheet.ts';
import { fan, type Shard } from './shards.ts';
import { seedOf } from './vessels.ts';

/** How far shards can stick up out of the top of the pile. */
const RAGGED = 50;
/** Shards painted with one call. */
const AT_ONCE = 30;
const JUMP_SECONDS = 0.32;
/** This many shards are remembered, if their area is no less than `least` and no more than `biggest`, so that what comes loose isn't a few great plates. Once there are so many, a new one takes an old one's place this often, so that they come from the last few runs. */
const REMEMBERS = { most: 300, least: 80, biggest: 1500, often: 0.2 } as const;

/** A sliver no bigger than `size`. */
function crumb(size: number): Point[] {
  const first = Math.random() * 6.28;
  return [0, 1, 2].map(i => first + i * 2.1 + Math.random() * 0.8).map((a): Point => [Math.cos(a) * size, Math.sin(a) * size * 0.7]);
}

/** Adds a shard as it lies, to be painted. `shade` is 1 for the shade it throws, and 0 for the shard. For `lit` see LAY_FRAGMENT. */
export function put(batch: Batch, s: Shard, outline: Point[], middle: Point, x: number, y: number, size: number, shade: number, lit = 1): void {
  const g = s.glass, row = KIND_NAMES.indexOf(g.kind);
  for (const [[qx, qy], inside] of fan(outline)) batch.add(x, y, qx, qy, ...middle, s.turn, size, s.axis, s.tilt, g.hue, row, lit, (seedOf(g) + s.x) % 97, inside, shade);
}

/**
 * The broken glass on the floor. Each shard is painted once, as colour and the way it faces, onto a bed whose size never
 * changes, and one pass over that strip lights all of it each frame.
 */
export class Pile {
  private bed: Target;
  private spare: Target;
  private seen: Shard[] = [];
  private batch: Batch;
  private programs: Record<'lay' | 'light' | 'clear', Program>;
  private depths: WebGLTexture;
  /** The highest place that anything lies, and nothing at all to begin with. */
  private top: number = BED.top + BED.height;
  private hop = { height: 0, began: -1 };
  private lift = 0;
  /** A ring along the floor: from where, how far it has got, and how high it lifts what it passes. */
  ring: [number, number, number] = [0, 0, 0];
  /** How much of it is seen, from 0 to 1. */
  fade = 1;
  private nothing: WebGLVertexArrayObject;
  private gl: GL;

  constructor(gl: GL) {
    this.gl = gl;
    this.programs = { lay: compile(gl, LIBRARY, layVertex(BED), LAY_FRAGMENT, GLASS_NAMES), light: compile(gl, LIBRARY, PILE_VERTEX, PILE_FRAGMENT), clear: compile(gl, LIBRARY, FULL, CLEAR_FRAGMENT) };
    this.bed = target(gl, BED.width, BED.height, [gl.RGBA8, gl.RGBA8]);
    this.spare = target(gl, BED.width, BED.height, [gl.RGBA8, gl.RGBA8]);
    this.batch = new Batch(gl, SHARD_SIZES, 12000);
    this.nothing = gl.createVertexArray();
    this.depths = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.depths);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }

  /** Paints shards onto the pile for good. It leaves the pile's own target bound. */
  lay(shards: Shard[], bed: Bed, profiles: WebGLTexture): void {
    if (!shards.length) return;
    const { gl } = this;
    into(gl, this.bed);
    shards.forEach((s, i) => {
      const size = GLASS[s.glass.kind].scale;
      put(this.batch, s, s.outline.map(([x, y]): Point => [x * 1.1, y * 1.1]), s.middle, s.x, s.y + 5, size, 1);
      put(this.batch, s, s.outline, s.middle, s.x, s.y, size, 0);
      for (let n = Math.random() * 2; n > 1; n--) put(this.batch, s, crumb(3 + Math.random() ** 2 * 9), [0, 0], s.x + (Math.random() - 0.5) * 40, s.y + Math.random() * 8, 1, 0);
      const area = areaOf(s.outline) * size * size;
      if (area >= REMEMBERS.least && area <= REMEMBERS.biggest && (this.seen.length < REMEMBERS.most || Math.random() < REMEMBERS.often)) this.seen[this.seen.length < REMEMBERS.most ? this.seen.length : Math.floor(Math.random() * REMEMBERS.most)] = s;
      this.top = Math.min(this.top, s.y - RAGGED);
      if (i % AT_ONCE === AT_ONCE - 1 || i === shards.length - 1) this.batch.flush(this.programs.lay, { F: profiles });
    });
    this.top = Math.max(BED.top, this.top);
    this.measure(bed);
  }

  /** One of the shards laid not long ago, or null before there are any. */
  some(): Shard | null { return this.seen[Math.floor(Math.random() * this.seen.length)] ?? null; }

  /** The floor is bare from here on. Up to `was` it had been already. */
  clear(bed: Bed, from: number, was: number): void {
    const { gl } = this, lo = Math.max(0, Math.floor(from - BED.left) - 60), wide = Math.min(BED.width, Math.ceil(was - BED.left) + 60) - lo;
    for (let i = Math.max(0, Math.ceil(indexOf(from))); i < bed.all.length; i++) bed.all[i] = 0;
    this.measure(bed);
    if (wide <= 0) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(lo, 0, wide, BED.height);
    pass(gl, this.programs.clear, this.spare, { A: this.bed.textures[0]!, B: this.bed.textures[1]!, uFrom: from });
    gl.disable(gl.SCISSOR_TEST);
    this.bed.textures.forEach((t, i) => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, lo, 0, lo, 0, wide, BED.height);
    });
    this.top = Math.max(BED.top, FLOOR - Math.max(...bed.all) - RAGGED);
  }

  /** Tells the graphics card how deep the pile now is. */
  private measure(bed: Bed): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.depths);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, bed.all.length, 1, 0, gl.RED, gl.FLOAT, bed.all);
  }

  /** Throws the whole pile up this many units for an instant. Never call it with reduced motion. */
  jump(amount: number): void { this.hop = { height: amount, began: -1 }; }

  /** Draws all of it over the target that is bound. */
  draw(seconds: number): void {
    const { hop } = this;
    if (hop.began < 0) hop.began = seconds;
    const part = (seconds - hop.began) / JUMP_SECONDS;
    this.lift = part >= 0 && part < 1 ? hop.height * 4 * part * (1 - part) : 0;
    this.strip(this.top, [BED.left, BED.left + BED.width], 0);
  }

  /** Draws what lies in front of a piece of glass that stands in it, `reach` to each side of `x`. */
  drawFront(x: number, reach: number): void {
    const across = [Math.max(BED.left, x - reach), Math.min(BED.left + BED.width, x + reach)] as const;
    this.strip(Math.max(this.top, FLOOR - PILE.ankles - 16), across, 1);
  }

  private strip(top: number, across: readonly [number, number], front: number): void {
    const { gl, bed } = this;
    if (this.top >= BED.top + BED.height) return;
    use(gl, this.programs.light, { A: bed.textures[0]!, B: bed.textures[1]!, D: this.depths, uTop: top - this.ring[2], uSpan: across, uLift: this.lift, uFront: front, uRing: this.ring, uFade: this.fade });
    gl.bindVertexArray(this.nothing);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }
}
