import { PILE } from '../data/pile.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import type { Shard } from './shards.ts';
import type { Vessels } from './vessels.ts';

/** How long glass is on its way to the heap from right in front of it, and how much longer from the far wall. */
const TAKES = { near: 0.26, far: 0.26 } as const;
/** The nearer it gets, the faster it goes. */
const PULLS = 1.5;
/** How large glass looks on the heap, which is further from the eye. */
const FAR_OFF = 0.8;

export const between = (a: number, b: number) => a + Math.random() * (b - a);
/** Seconds that glass from here is on its way. */
export const lasting = (x: number): number => TAKES.near + TAKES.far * Math.max(0, 1 - x / PLAY.width);
/** How far along its way it is, from 0 to 1. */
export const drawn = (part: number): number => Math.min(1, Math.max(0, part)) ** PULLS;

/** Where on the heap a shard is going, and which of its places that is. */
export interface Goal { x: number; y: number; slot: number }
interface Drifter { shard: Shard; from: readonly [number, number]; goal: Goal; glass: number; gone: number; lasts: number; high: number; hops: number; near: number }

/** Loose shards on their way to the heap. */
export class Drift {
  private all: Drifter[] = [];

  get empty(): boolean { return !this.all.length; }

  /** `glass` is how much of the pile it stands for. It lies where it is for `wait` seconds first. */
  add(shard: Shard, goal: Goal, glass: number, wait = 0, lasts = lasting(shard.x) * between(0.88, 1.12)): void {
    this.all.push({ shard, from: [shard.x, shard.y], goal, glass, gone: -wait, lasts, high: between(25, 110), hops: Math.max(1, Math.round(Math.abs(goal.x - shard.x) / between(500, 1100))), near: shard.near });
  }

  /** Moves them all, and returns what has got there. */
  advance(seconds: number): { shard: Shard; goal: Goal; glass: number }[] {
    const there = this.all.filter(d => (d.gone += seconds) >= d.lasts);
    for (const d of this.all) if (d.gone > 0) move(d);
    this.all = this.all.filter(d => d.gone < d.lasts);
    return there;
  }

  draw(vessels: Vessels): void { for (const { shard } of this.all) vessels.shard(shard); }
}

function move({ shard: s, from, goal, gone, lasts, high, hops, near }: Drifter): void {
  const part = Math.min(1, gone / lasts), u = drawn(part), was = s.x, back = u ** 2;
  // what was in the air comes down to the floor first
  const low = Math.max(from[1], Math.min(FLOOR - PILE.ankles, from[1] + 900 * part));
  s.x = from[0] + (goal.x - from[0]) * u;
  s.y = low + (goal.y - low) * back - high * Math.abs(Math.sin(Math.PI * hops * u));
  s.turn += s.spin * (s.x - was) * 0.02;
  s.tilt += s.tumble * (s.x - was) * 0.02;
  s.near = near + (FAR_OFF - near) * back;
}
