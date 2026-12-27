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
  inertia: number;
}

function span(kind: KindName, from: number, to: number, slices: number): Outline {
  const s = GLASS[kind].scale, points: Point[] = [];
  for (let i = 0; i <= slices; i++) {
    const y = from + ((to - from) * i) / slices, r = Math.max(2, PROFILES[kind].radius(y) - 1);
    points.push([-r * s, y * s], [r * s, y * s]);
  }
  return convex(hull(points));
}

const furthest = (outline: Outline[]) =>
  Math.max(...outline.flatMap(o => o.round ? [Math.hypot(o.x, o.y) + o.r] : o.v.map(p => Math.hypot(p[0], p[1]))));

function shape(kind: KindName): Shape {
  const g = GLASS[kind], p = PROFILES[kind], s = g.scale;
  const top = p.top * s, foot = p.foot * s, halfWidth = p.widest * s;
  let outline: Outline[];
  if (g.ball) outline = [{ round: true, x: 0, y: 0, r: g.ball }];
  else if (p.neck !== null) outline = [span(kind, p.top, p.neck, 3), span(kind, p.neck + 2, p.foot - 0.5, 5)];
  else outline = [span(kind, p.top + 1, p.foot - 0.5, 7)];
  return {
    outline, top, foot, halfWidth,
    reach: furthest(outline) + 2,
    tie: top - TIE_ABOVE[g.class],
    inertia: (g.weight * ((foot - top) ** 2 + (2 * halfWidth) ** 2)) / 12,
  };
}

export const SHAPES = Object.fromEntries(KIND_NAMES.map(k => [k, shape(k)])) as Record<KindName, Shape>;
