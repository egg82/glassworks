import { GLASS, KIND_NAMES, TIE_ABOVE, type KindName } from '../../data/glass.ts';
import type { Point } from '../world.ts';
import { convex, hull, type Outline } from './outline.ts';
import { PROFILES } from './profile.ts';

/** A kind of glass as the rules handle it, in the piece's own frame: y runs from lip to foot, x is 0 on its axis. */
export interface Shape {
  outline: Outline[];
  /** Everything of it lies within this of its middle. */
  reach: number;
  top: number; foot: number; halfWidth: number;
  /** Where its rope is tied. */
  tie: number;
  /** Where its middle lies on its profile, in the profile's units. It is 0 unless the piece came off something bigger. */
  middle: Point;
  inertia: number;
}

function span(kind: KindName, middle: number, from: number, to: number, slices: number): Outline {
  const s = GLASS[kind].scale, points: Point[] = [];
  for (let i = 0; i <= slices; i++) {
    const y = from + ((to - from) * i) / slices, r = Math.max(2, PROFILES[kind].radius(y) - 1);
    points.push([-r * s, (y - middle) * s], [r * s, (y - middle) * s]);
  }
  return convex(hull(points));
}

const furthest = (outline: Outline[]) =>
  Math.max(...outline.flatMap(o => o.round ? [Math.hypot(o.x, o.y) + o.r] : o.v.map(p => Math.hypot(p[0], p[1]))));

/** A chunk turns about its own middle, not that of what it was cut from. */
function chunk(kind: KindName, cut: readonly (readonly [number, number])[]): Shape {
  const { scale: s, weight } = GLASS[kind], v = hull(cut.map(([x, y]): Point => [x, y]));
  let twice = 0, mx = 0, my = 0;
  v.forEach((p, i) => {
    const q = v[(i + 1) % v.length]!, a = p[0] * q[1] - q[0] * p[1];
    twice += a; mx += (p[0] + q[0]) * a; my += (p[1] + q[1]) * a;
  });
  const middle: Point = [mx / (3 * twice), my / (3 * twice)], outline = [convex(v.map((p): Point => [(p[0] - middle[0]) * s, (p[1] - middle[1]) * s]))];
  const own = outline[0]!.round ? [] : outline[0]!.v, top = Math.min(...own.map(p => p[1])), foot = Math.max(...own.map(p => p[1])), halfWidth = Math.max(...own.map(p => Math.abs(p[0])));
  return { outline, top, foot, halfWidth, reach: furthest(outline) + 2, tie: top, middle, inertia: (weight * ((foot - top) ** 2 + (2 * halfWidth) ** 2)) / 12 };
}

function shape(kind: KindName): Shape {
  if (GLASS[kind].cut) return chunk(kind, GLASS[kind].cut);
  const g = GLASS[kind], p = PROFILES[kind], s = g.scale, middle = g.keeps ? (p.top + p.foot) / 2 : 0;
  const top = (p.top - middle) * s, foot = (p.foot - middle) * s, halfWidth = p.widest * s;
  let outline: Outline[];
  if (g.ball) outline = [{ round: true, x: 0, y: 0, r: g.ball }];
  else if (p.neck !== null) outline = [span(kind, middle, p.top, p.neck, 3), span(kind, middle, p.neck + 2, p.foot - 0.5, 5)];
  else outline = [span(kind, middle, p.top + 1, p.foot - 0.5, 7)];
  return {
    outline, top, foot, halfWidth,
    reach: furthest(outline) + 2,
    tie: g.arm?.tie ?? top - TIE_ABOVE[g.class],
    middle: [0, middle],
    inertia: (g.weight * ((foot - top) ** 2 + (2 * halfWidth) ** 2)) / 12,
  };
}

export const SHAPES = Object.fromEntries(KIND_NAMES.map(k => [k, shape(k)])) as Record<KindName, Shape>;
