import { areaOf } from '../../src/rules/breaking/sheet.ts';
import type { Point } from '../../src/rules/world.ts';

/** How far a cut may lean from straight across, in radians, how near the middle it falls, and how far its kink lies off it. */
const LEAN = 1.1, FALLS = [0.3, 0.7] as const, KINK = 0.22;
/** A bit is done once it is smaller than the usual size times a number between these. */
const DONE = [0.55, 2.1] as const;
const between = (a: number, b: number) => a + Math.random() * (b - a);

export function middleOf(outline: Point[]): Point {
  return [outline.reduce((t, p) => t + p[0], 0) / outline.length, outline.reduce((t, p) => t + p[1], 0) / outline.length];
}

/** Which way the longest part of an outline runs. */
function longWay(outline: Point[]): number {
  const [mx, my] = middleOf(outline);
  let xx = 0, yy = 0, xy = 0;
  for (const [x, y] of outline) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  return Math.atan2(2 * xy, xx - yy) / 2;
}

/** Where a straight line across an outline enters and leaves it, and the sides it does that on. Of several such stretches, the longest. */
function crossing(outline: Point[], ux: number, uy: number, at: number): { side: number; p: Point }[] {
  const met = outline.flatMap((p, side) => {
    const q = outline[(side + 1) % outline.length]!, a = p[0] * ux + p[1] * uy - at, b = q[0] * ux + q[1] * uy - at, f = a / (a - b);
    return a < 0 === b < 0 ? [] : [{ side, p: [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f] as Point }];
  });
  const over = (m: { p: Point }) => m.p[1] * ux - m.p[0] * uy, long = (i: number) => over(met[i + 1]!) - over(met[i]!);
  met.sort((a, b) => over(a) - over(b));
  let best = 0;
  for (let i = 2; i + 1 < met.length; i += 2) if (long(i) > long(best)) best = i;
  return met.slice(best, best + 2);
}

/** The corners after one side of an outline, up to the start of another. */
function corners(outline: Point[], after: number, upTo: number): Point[] {
  const n = (upTo - after + outline.length) % outline.length;
  return Array.from({ length: n }, (_, i) => outline[(after + 1 + i) % outline.length]!);
}

/** Snaps an outline in two across its long way, with one kink in the break. */
function snap(outline: Point[]): Point[][] {
  const way = longWay(outline) + (Math.random() - 0.5) * LEAN, ux = Math.cos(way), uy = Math.sin(way), along = outline.map(([x, y]) => x * ux + y * uy);
  const from = Math.min(...along), [a, b] = crossing(outline, ux, uy, from + (Math.max(...along) - from) * between(...FALLS));
  if (!a || !b) return [outline];
  const off = (Math.random() - 0.5) * KINK * Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), kink: Point = [(a.p[0] + b.p[0]) / 2 + ux * off, (a.p[1] + b.p[1]) / 2 + uy * off];
  return [[a.p, ...corners(outline, a.side, b.side), b.p, kink], [b.p, ...corners(outline, b.side, a.side), a.p, kink]];
}

/** Cuts an outline into bits of about the `usual` area. Together they are exactly what was cut. */
export function bitsOf(outline: Point[], usual: number): Point[][] {
  const out: Point[][] = [], left = [outline];
  for (let next = left.pop(); next; next = left.pop()) {
    const parts = areaOf(next) < usual * between(...DONE) ? [] : snap(next);
    if (parts.length > 1) left.push(...parts);
    else out.push(next);
  }
  return out;
}
