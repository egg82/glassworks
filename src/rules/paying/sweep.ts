import { COLUMNS, FILLS, HEAP, PILE, SWEEP } from '../../data/pile.ts';
import { PLAY } from '../../data/room.ts';

/**
 * Where the worth on the floor lies, by the pile's columns. It says only how the worth is shared out: how much there is in all is the
 * one number that is kept, so nothing here can add to it or lose any.
 */
export interface Spread { columns: Float64Array; falling: { x: number; worth: number; left: number }[] }

/** One push along the floor, from where the hand went down to where it has got to. */
export interface Push {
  from: number; at: number;
  /** The first column the heap hasn't reached yet. */
  next: number;
  /** All it has gathered: how much glass, as an area of the pile, and the worth in it. What has gone over the edge is still counted here. */
  glass: number; worth: number;
  /** What has been paid for it so far. */
  paid: number;
}

const { column } = PILE, { width } = PLAY;
const sum = (all: Iterable<number>): number => { let t = 0; for (const v of all) t += v; return t; };

export const emptySpread = (): Spread => ({ columns: new Float64Array(COLUMNS), falling: [] });

/** How full a pile of this worth usually is, from 0 to 1. */
export const fullness = (worth: number): number => 1 - Math.exp(-worth / FILLS);

/** Adds worth to the columns by a weight for each. */
function share(columns: Float64Array, worth: number, weigh: (i: number) => number): void {
  const weights = Array.from(columns, (_, i) => weigh(i)), all = sum(weights);
  if (all > 0) weights.forEach((w, i) => { columns[i]! += (worth * w) / all; });
}

/** Shares worth out by how deep the glass lies, for a floor of which only the number was kept. */
export const spreadOver = (spread: Spread, worth: number, depths: ArrayLike<number>): void => share(spread.columns, worth, i => depths[i]!);

/** Glass has broken here, and is on its way down. */
export function dropped(spread: Spread, x: number, worth: number): void {
  if (worth > 0) spread.falling.push({ x: Math.max(0, Math.min(width, x)), worth, left: SWEEP.falls });
}

/** Lets what is falling come down onto its columns. */
export function settle(spread: Spread, seconds: number): void {
  for (const f of spread.falling) if ((f.left -= seconds) <= 0) share(spread.columns, f.worth, i => Math.max(0, 1 - Math.abs(i * column - f.x) / SWEEP.scatters));
  spread.falling = spread.falling.filter(f => f.left > 0);
}

export function beginPush(x: number): Push {
  const from = x < width * SWEEP.near ? 0 : Math.min(x, width);
  return { from, at: from, next: Math.ceil(from / column), glass: 0, worth: 0, paid: 0 };
}

/** Where a hand at `x` is pushing to. */
export const reaches = (x: number): number => (x > width * (1 - SWEEP.near) ? width : x);

/** How high the heap stands `u` of the way along it, against its tallest. */
export const heapAt = (u: number): number => (u < 0 || u > 1 ? 0 : Math.min(1, 0.7 + 2 * u) * (1 - u ** 1.8));
const SLICES = 60;
const slices = Array.from({ length: SLICES }, (_, i) => heapAt((i + 0.5) / SLICES)), WHOLE = sum(slices);

/** How tall and how long a heap of so much glass is. */
export function heapOf(glass: number): { tall: number; long: number } {
  const full = (glass * SLICES) / WHOLE, tall = Math.min(HEAP.tallest, Math.sqrt(full * HEAP.steep));
  return { tall, long: tall ? Math.min(HEAP.longest, full / tall) : 0 };
}

/** The share of what was gathered that hasn't gone over the edge. */
export function stays({ at, glass }: Push): number {
  if (at >= width) return 0;
  const inside = (width - at) / (heapOf(glass).long || 1);
  return inside >= 1 ? 1 : sum(slices.map((s, i) => s * Math.max(0, Math.min(1, inside * SLICES - i)))) / WHOLE;
}

/** The hand moves on to `to`, and the heap takes in all that it reaches. Moving back does nothing. */
export function pushOn(spread: Spread, push: Push, to: number, depths: ArrayLike<number>): void {
  const first = Math.ceil(push.at / column);
  push.at = Math.max(push.at, to);
  for (let i = first; i < COLUMNS && (push.at >= width || i * column <= push.at + heapOf(push.glass).long); i++) {
    if (i >= push.next) {
      push.glass += depths[i]! * column;
      push.next = i + 1;
    }
    push.worth += spread.columns[i]!;
    spread.columns[i] = 0;
  }
}

/** What has burnt since this was last asked, out of a floor worth `floor`. It is whole units until the last of it goes. */
export function burnt(spread: Spread, push: Push, floor: number): number {
  const stay = stays(push), gone = push.worth * (1 - stay), left = push.worth * stay + sum(spread.columns) + sum(spread.falling.map(f => f.worth));
  const whole = floor + push.paid, all = push.at >= width ? whole : 0;
  const due = left > 0 ? Math.min(whole - 1, Math.floor((whole * gone) / (gone + left))) : all;
  const now = Math.max(0, Math.min(floor, due - push.paid));
  push.paid += now;
  return now;
}

/** How high the glass of a heap that was let go lies at `x`, against its tallest. */
export function slumpAt({ at, glass }: Push, x: number): number {
  const long = heapOf(glass).long * HEAP.runs || 1;
  return x < at ? Math.max(0, 1 - (at - x) / HEAP.back) : Math.max(0, 1 - (x - at) / long) ** 0.8;
}

/** The hand lets go: what hasn't burnt lies where the heap slumps. */
export function letGo(spread: Spread, push: Push): void {
  share(spread.columns, push.worth * stays(push), i => (i * column < width ? slumpAt(push, i * column) : 0));
}
