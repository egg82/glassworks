import { GLASS, KIND_NAMES, type KindName } from '../data/glass.ts';
import { areaOf } from '../rules/breaking/sheet.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import type { Point } from '../rules/world.ts';
import { fan, type Look } from './shards.ts';

/** How thick a broken edge is, in the vessel's units, but never more than this share of the piece's narrow width. */
const EDGE = { thin: 1.7, middle: 2.4, thick: 7 } as const, OF_WIDTH = 0.25, LEAST = 0.9;
/** How far out of flat a corner may lie, as a share of the piece's size, for small pieces and big ones. Near the vessel's sides the wall runs straight back, and a piece would fold. */
const BOWS = { small: 0.3, big: 0.5 } as const;
/** A piece of this size or more is big. It gets corners along its sides, no further apart than `apart`, and a ring of places halfway in, so that its face is round too. */
const BIG = 34, APART = 26;

/** How far out a kind's wall is at a place on it. A pressed brick is flat. */
function depthAt(kind: KindName, flat: boolean, x: number, y: number): number {
  const r = flat ? 0 : PROFILES[kind].radius(y);
  return Math.sqrt(Math.max(0, r * r - x * x));
}

/** Outlines run a little past the vessel, and the glass shader cuts that off. A broken edge has to start where the glass really ends. */
function within(kind: KindName, outline: Point[], [mx, my]: Point): Point[] {
  const p = PROFILES[kind];
  return outline.map(([x, y]) => {
    const u = mx + x, from = Math.max(p.top + 0.5, Math.min(p.foot - 0.5, my + y)), inward = from > (p.top + p.foot) / 2 ? -1 : 1;
    let best: Point = [x, y], least = Infinity;
    // the nearest place on the vessel, looking a little way up or down from a rounded foot or lip
    for (let k = 0; k <= 12 && least > 0; k++) {
      const h = from + k * inward, r = Math.max(0, p.radius(h) - 0.5), at = Math.max(-r, Math.min(r, u)), off = Math.hypot(at - u, h - my - y);
      if (off < least) { least = off; best = [at - mx, h - my]; }
    }
    return best;
  });
}

/** How wide a piece is where it is narrowest. */
function narrow(outline: Point[]): number {
  return Math.min(...Array.from({ length: 12 }, (_, i) => {
    const c = Math.cos((i * Math.PI) / 12), s = Math.sin((i * Math.PI) / 12), along = outline.map(([x, y]) => x * c + y * s);
    return Math.max(...along) - Math.min(...along);
  }));
}

/** The same outline with more corners along its long sides. */
const closer = (outline: Point[]): Point[] => outline.flatMap((p, i) => {
  const q = outline[(i + 1) % outline.length]!, n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / APART) || 1;
  return Array.from({ length: n }, (_, k): Point => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
});

/** A fan with a ring of places halfway in: three triangles for each one. */
function ringed(triangles: ReturnType<typeof fan>): ReturnType<typeof fan> {
  const out: [Point, number][] = [], half = ([x, y]: Point): Point => [x / 2, y / 2];
  for (let i = 0; i < triangles.length; i += 3) {
    const [middle, inside] = triangles[i]!, p = triangles[i + 1]![0], q = triangles[i + 2]![0], a = half(p), b = half(q);
    out.push([middle, inside], [a, inside / 2], [b, inside / 2], [a, inside / 2], [p, 0], [q, 0], [a, inside / 2], [q, 0], [b, inside / 2]);
  }
  return out;
}

/**
 * The vertices of a flying piece, as rows for the shard shader: its face, where every corner lies on the round wall it came from, and
 * a broken edge all round it. `flat` glass was pressed, not spun. What moves is left at 0.
 */
export function solid(g: Look, seen: Point[], middle: Point, axis: number, seed: number, flat: boolean): Float32Array {
  const { class: weight, scale } = GLASS[g.kind], near = within(g.kind, seen, middle), size = Math.sqrt(areaOf(near)), big = !flat && size * scale >= BIG;
  const outline = big ? within(g.kind, closer(near), middle) : near, row = KIND_NAMES.indexOf(g.kind), out: number[] = [], next = (i: number) => outline[(i + 1) % outline.length]!;
  let twice = 0, deep = 0;
  outline.forEach((p, i) => { const q = next(i); twice += p[0] * q[1] - q[0] * p[1]; deep += depthAt(g.kind, flat, middle[0] + p[0], middle[1] + p[1]); });
  const turn = Math.sign(twice) || 1, out_ = (deep / outline.length + depthAt(g.kind, flat, ...middle)) / 2;
  const bows = Math.max(1, size * (big ? BOWS.big : BOWS.small)), thick = Math.max(LEAST, Math.min(EDGE[weight], narrow(near) * OF_WIDTH));
  const put = ([x, y]: Point, inside: number, wx: number, wy: number, side: number) =>
    out.push(0, 0, x, y, ...middle, 0, 0, axis, 0, g.hue, row, 0, seed, inside, 0, wx, wy, side, 1, out_, bows, thick);
  const face = fan(outline);
  for (const [p, inside] of big ? ringed(face) : face) put(p, inside, 0, 0, 0);
  outline.forEach((p, i) => {
    const q = next(i), long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, wx = turn * (q[1] - p[1]) / long, wy = turn * (p[0] - q[0]) / long;
    for (const [at, side] of [[p, 1], [q, 1], [q, 2], [p, 1], [q, 2], [p, 2]] as const) put(at, 0, wx, wy, side);
  });
  return new Float32Array(out);
}
