import { WAYS } from '../data/breaking.ts';
import { GLASS } from '../data/glass.ts';
import { GRAVITY } from '../data/motion.ts';
import { BED, surface } from '../data/pile.ts';
import { PLAY } from '../data/room.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import { areaOf, type Piece } from '../rules/breaking/sheet.ts';
import type { Blow, Glass, Point } from '../rules/world.ts';
import { Bed } from './bed.ts';

/** All that a piece of broken glass still shows of what it came from. */
export type Look = Pick<Glass, 'id' | 'kind' | 'hue'> & { piece?: Glass['piece'] };

/** One piece of broken glass in the air. Only for looks: it harms nothing. */
export interface Shard {
  glass: Look; outline: Point[]; middle: Point;
  x: number; y: number; vx: number; vy: number;
  turn: number; spin: number; axis: number; tilt: number; tumble: number;
  /** Seconds before the break reaches it, and seconds since it came to rest. */
  wait: number; resting: number;
  /** Seconds since it broke loose. */
  flown: number;
  /** How near the eye it is. A few are thrown right at the player. */
  near: number; nearing: number;
  /** How far to the front of the pile it lands, from 0 to 1, how far below its line so it lies in the pile, and the turn and tilt it comes to lie at. */
  lane: number; sunk: number; lies: readonly [turn: number, tilt: number]; laid: boolean;
}

const MOST = 1600;
/** Shards fly this far out: the side walls slant away from the play area. */
const ENDS = [BED.left + 16, BED.left + BED.width - 16] as const;
/** Seconds a shard takes to lie down once it has landed, and then to fade over its likeness in the pile. */
const LIE = 0.2;
const FADE = 0.4;
const either = () => (Math.random() < 0.5 ? -1 : 1);

export function middleOf(outline: Point[]): Point {
  let x = 0, y = 0;
  for (const p of outline) { x += p[0]; y += p[1]; }
  return [x / outline.length, y / outline.length];
}

/** A corner that adds less than this share of a piece's area is left out. Every corner costs three on the graphics card, every frame. */
const PLAIN = 0.035;

/** The same outline with the corners nobody would see left out. */
function plain(outline: Point[]): Point[] {
  const out = [...outline], least = areaOf(outline) * PLAIN;
  const adds = (i: number) => {
    const n = out.length, [ax, ay] = out[(i + n - 1) % n]!, [bx, by] = out[i]!, [cx, cy] = out[(i + 1) % n]!;
    return Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2;
  };
  const added = out.map((_, i) => adds(i));
  while (out.length > 4) {
    let at = 0;
    for (let i = 1; i < added.length; i++) if (added[i]! < added[at]!) at = i;
    if (added[at]! > least) break;
    out.splice(at, 1);
    added.splice(at, 1);
    for (const i of [(at + out.length - 1) % out.length, at % out.length]) added[i] = adds(i);
  }
  return out;
}

/** Which way the longest part of an outline runs. */
export function longWay(outline: Point[]): number {
  let xx = 0, yy = 0, xy = 0;
  for (const [x, y] of outline) { xx += x * x; yy += y * y; xy += x * y; }
  return Math.atan2(2 * xy, xx - yy) / 2;
}

/** The angle nearest to `from` that is `to`, or half a turn round from it. */
const near = (from: number, to: number): number => to + Math.round((from - to) / Math.PI) * Math.PI;

export class Shards {
  all: Shard[] = [];
  /** How many came to rest in the last `advance`, and where the first of them did. */
  rested = 0;
  restedX = 0;
  readonly bed = new Bed();
  /** Shards that have come to lie, until the pile takes them. */
  private lying: Shard[] = [];

  /** How much room the air has for more, from 1 to 0. */
  protected room = (): number => Math.max(0, 1 - this.all.length / MOST);

  /** Sends a piece flying apart, the way its class goes. */
  burst(g: Glass, blow: Blow, pieces: Piece[]): void {
    const usual = pieces.reduce((t, p) => t + p.area, 0) / pieces.length, room = this.room();
    pieces.forEach((p, i) => { if (room >= 0.3 || i % 2 === 0) this.loosen(g, blow, p, usual, room); });
  }

  /** Throws one piece of `g` off it. The smaller it is against the usual area, the harder. */
  protected loosen(g: Glass, blow: Blow, p: Piece, usual: number, room: number): Shard {
    const { scale, class: weight } = GLASS[g.kind], way = WAYS[weight], c = Math.cos(g.a), s = Math.sin(g.a), [mx, my] = SHAPES[g.kind].middle;
    const middle = middleOf(p.outline), rx = (middle[0] * c - middle[1] * s) * scale, ry = (middle[0] * s + middle[1] * c) * scale;
    const fx = blow.x + (g.x - blow.x) * way.outward, fy = blow.y + (g.y - blow.y) * way.outward, dx = g.x + rx - fx, dy = g.y + ry - fy, d = Math.hypot(dx, dy) + 16;
    const push = (0.7 + Math.min(1.6, blow.speed / 650)) * way.push, f = (130 + Math.random() ** 2 * 560) * push * Math.min(1.9, Math.max(0.6, (usual / p.area) ** 0.4));
    const shard: Shard = {
      glass: g, middle: [middle[0] + mx, middle[1] + my], outline: plain(p.outline).map(([x, y]): Point => [x - middle[0], y - middle[1]]),
      x: g.x + rx, y: g.y + ry,
      vx: (g.vx - g.w * ry) * 0.9 + (dx / d) * f + (Math.random() - 0.5) * 120,
      vy: (g.vy + g.w * rx) * 0.9 + (dy / d) * f - 40 - Math.random() * 130,
      turn: g.a, spin: g.w * 0.6 + (Math.random() - 0.5) * 12, axis: Math.random() * Math.PI * 2, tilt: 0, tumble: either() * (3 + Math.random() * 14),
      wait: d / way.runs, resting: 0, flown: 0, near: 1, nearing: Math.random() < (weight === 'thick' ? 0.1 : 0.05) * room ? 1.1 + Math.random() * 1.8 : 0,
      lane: Math.random() ** 1.7, sunk: Math.min(24, Math.sqrt(p.area) * scale * 0.5), lies: [0, 0], laid: false,
    };
    this.all.push(shard);
    return shard;
  }

  advance(dt: number): void {
    this.rested = 0;
    for (const s of this.all) {
      if (s.wait > 0) { s.wait -= dt; continue; }
      if (s.resting) { this.lieDown(s, dt); continue; }
      s.flown += dt;
      s.vy += GRAVITY * 0.92 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.turn += s.spin * dt; s.tilt += s.tumble * dt; s.near += s.nearing * dt;
      if (s.x < ENDS[0] || s.x > ENDS[1]) {
        s.vx *= -0.35;
        s.x = Math.max(ENDS[0], Math.min(ENDS[1], s.x));
      }
      const ground = surface(this.bed.at(s.x), s.lane) + s.sunk * (1 - s.lane);
      if (s.y < ground || s.nearing) continue;
      s.y = ground;
      if (s.vy > 420 && Math.random() < 0.45) {
        s.vy *= -0.22; s.vx = s.vx * 0.5 + (Math.random() - 0.5) * 90;
        s.spin *= 0.6; s.tumble *= 0.6;
      } else {
        s.resting = dt;
        s.lies = [near(s.turn, (Math.random() - 0.5) * 1.3 - longWay(s.outline)), near(s.tilt, (Math.random() - 0.5) * 1.7)];
        if (!this.rested++) this.restedX = s.x;
      }
    }
    this.all = this.all.filter(s => s.y < PLAY.height + 200 && s.resting < LIE + FADE);
  }

  private lieDown(s: Shard, dt: number): void {
    s.resting += dt;
    const part = 1 - Math.exp(-dt * 16);
    s.turn += (s.lies[0] - s.turn) * part;
    s.tilt += (s.lies[1] - s.tilt) * part;
    if (s.laid || s.resting < LIE) return;
    s.laid = true;
    [s.turn, s.tilt] = s.lies;
    this.bed.add(s.x, areaOf(s.outline) * GLASS[s.glass.kind].scale ** 2);
    this.lying.push(s);
  }

  /** Gives up what has landed past `front`, and with `flying` what is still in the air there. What flies at the player goes on. */
  pull(front: number, flying: boolean): Shard[] {
    const goes = (s: Shard) => s.x > front && (s.resting > 0 || (flying && !s.nearing)), out = this.all.filter(goes);
    this.all = this.all.filter(s => !goes(s));
    this.lying = this.lying.filter(s => !goes(s));
    return out;
  }

  /** Hands over the shards that have come to lie since the last call, each of them once. */
  take(): Shard[] { return this.lying.splice(0); }
}

/** How much of a shard has faded into the pile, from 0 to 1. */
export const faded = (s: Shard): number => (s.laid ? Math.min(1, (s.resting - LIE) / FADE) : 0);

/** Triangles for a piece: a fan round its middle, with how far each corner lies inside its edge. */
export function fan(outline: Point[]): readonly (readonly [Point, number])[] {
  const size = Math.sqrt(areaOf(outline));
  return outline.flatMap((p, i) => {
    const q = outline[(i + 1) % outline.length]!, long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const inside = Math.min(size, Math.abs(p[0] * q[1] - q[0] * p[1]) / long);
    return [[[0, 0], inside], [p, 0], [q, 0]] as [Point, number][];
  });
}
