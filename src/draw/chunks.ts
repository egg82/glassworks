import { GLASS, KIND_NAMES, type KindName } from '../data/glass.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import { between, roll } from '../rules/random.ts';
import type { Point } from '../rules/world.ts';
import { fan } from './shards.ts';

/** How far a broken edge strays from the straight line it was cut along, as a share of its length. */
const STRAYS = 0.11;
const FACETS = [5, 8] as const;

/** The way glass really broke between two corners. It is the same from either end, so two chunks still fit together. */
function wandering(a: Point, b: Point): Point[] {
  if (a[0] > b[0]) return wandering(b, a).reverse();
  const dice = { state: Math.round(a[0] * 7919 + a[1] * 104729 + b[0] * 1299709 + b[1] * 15485863) >>> 0 };
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.round(between(dice, ...FACETS)), out: Point[] = [a];
  let off = 0;
  for (let i = 1; i < n; i++) {
    const t = (i + (roll(dice) - 0.5) * 0.7) / n;
    off = off * 0.45 + (roll(dice) - 0.5) * 2 * STRAYS;
    const by = off * Math.min(1, 4 * t * (1 - t) + 0.3);
    out.push([a[0] + dx * t - dy * by, a[1] + dy * t + dx * by]);
  }
  return [...out, b];
}

/** A chunk as it is seen. The rules use its straight cut. An edge that starts or ends inside the vessel is a break, and wanders. */
function seen(kind: KindName, cut: readonly (readonly [number, number])[]): Point[] {
  const [mx, my] = SHAPES[kind].middle, inside = ([x, y]: Point) => Math.abs(x) < PROFILES[kind].radius(y) * 0.8 && y < PROFILES[kind].foot - 8;
  return cut.flatMap(([x, y], i) => {
    const a: Point = [x, y], [u, v] = cut[(i + 1) % cut.length]!, b: Point = [u, v];
    return inside(a) || inside(b) ? wandering(a, b).slice(0, -1) : [a];
  }).map(([x, y]): Point => [x - mx, y - my]);
}

/** Every chunk's triangles, round its middle. */
export const CHUNKS: Partial<Record<KindName, ReturnType<typeof fan>>> = Object.fromEntries(
  KIND_NAMES.flatMap(k => { const { cut } = GLASS[k]; return cut ? [[k, fan(seen(k, cut))]] : []; }));
