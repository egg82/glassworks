import { PILE } from '../data/pile.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import type { Bed } from './bed.ts';
import type { Shard } from './shards.ts';
import type { Vessels } from './vessels.ts';

/** How long glass is on its way to the furnace from right in front of it, and how much longer from the far wall. */
const TAKES = { near: 0.26, far: 0.36 } as const;
/** The nearer it gets, the harder it is drawn. */
const PULLS = 1.7;

export const between = (a: number, b: number) => a + Math.random() * (b - a);
/** Seconds that glass from here is on its way. */
export const lasting = (x: number): number => TAKES.near + TAKES.far * Math.max(0, 1 - x / PLAY.width);
/** How far along its way it is, from 0 to 1. */
export const drawn = (part: number): number => Math.min(1, Math.max(0, part)) ** PULLS;

/** Where a shard is going: onto the heap, `up` of the way to its top, or to a place in the fire. */
export type Goal = { x: number; up: number } | { fire: readonly [number, number] };
interface Drifter { shard: Shard; from: readonly [number, number]; goal: Goal; glass: number; gone: number; lasts: number; high: number; hops: number }

/** Loose shards on their way along the floor to the furnace. */
export class Drift {
  private all: Drifter[] = [];

  get empty(): boolean { return !this.all.length; }

  /** `glass` is how much of the pile it stands for. It lies where it is for `wait` seconds first. */
  add(shard: Shard, goal: Goal, glass: number, wait = 0): void {
    const lasts = lasting(shard.x) * between(0.88, 1.15), low = 'fire' in goal ? 0.5 : 1;
    this.all.push({ shard, from: [shard.x, shard.y], goal, glass, gone: -wait, lasts, high: between(12, 95) * low, hops: Math.max(1, Math.round((PLAY.width - shard.x) / between(500, 1100))) });
  }

  /** Moves them all, and returns what has got there. */
  advance(seconds: number, bed: Bed): { shard: Shard; goal: Goal; glass: number }[] {
    const there = this.all.filter(d => (d.gone += seconds) >= d.lasts);
    for (const d of this.all) if (d.gone > 0) move(d, bed);
    this.all = this.all.filter(d => d.gone < d.lasts);
    return there;
  }

  draw(vessels: Vessels): void { for (const { shard } of this.all) vessels.shard(shard); }
}

function move({ shard: s, from, goal, gone, lasts, high, hops }: Drifter, bed: Bed): void {
  const part = Math.min(1, gone / lasts), u = drawn(part), was = s.x, [x, y] = 'fire' in goal ? goal.fire : [goal.x, FLOOR - bed.at(goal.x) * goal.up];
  // it comes down to the floor first, and climbs only at the end
  const low = Math.max(from[1], FLOOR - PILE.ankles), down = Math.min(1, part * 3) ** 2, up = u ** 3;
  s.x = from[0] + (x - from[0]) * u;
  s.y = (from[1] + (low - from[1]) * down) * (1 - up) + y * up - high * Math.abs(Math.sin(Math.PI * hops * u));
  s.turn += s.spin * (s.x - was) * 0.02;
  s.tilt += s.tumble * (s.x - was) * 0.02;
  if ('fire' in goal) s.near = Math.min(1, (1 - part) * 6);
}
