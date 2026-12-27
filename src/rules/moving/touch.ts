import type { Point } from '../world.ts';
import type { Outline } from './outline.ts';

/** Where two outlines overlap: the direction from the first to the second, and up to two places with their depth. */
export interface Touch { n: Point; at: [x: number, y: number, depth: number][] }

type Sided = Extract<Outline, { round: false }>;
type Disc = Extract<Outline, { round: true }>;

/** The side of `a` that `b` is least behind, and by how much. */
function leastBehind(a: Sided, b: Sided): [number, number] {
  let best = -1e9, side = 0;
  for (let i = 0; i < a.v.length; i++) {
    const n = a.n[i]!, o = a.v[i]!;
    let nearest = 1e9;
    for (const p of b.v) nearest = Math.min(nearest, (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1]);
    if (nearest > best) {
      best = nearest;
      side = i;
      if (nearest > 0) break;
    }
  }
  return [best, side];
}

function discs(a: Disc, b: Disc): Touch | null {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), r = a.r + b.r;
  if (d >= r) return null;
  const n: Point = d > 0.01 ? [dx / d, dy / d] : [0, 1];
  return { n, at: [[a.x + n[0] * a.r, a.y + n[1] * a.r, r - d]] };
}

function sidedAndDisc(a: Sided, b: Disc): Touch | null {
  let best = -1e9, side = 0;
  for (let i = 0; i < a.v.length; i++) {
    const d = (b.x - a.v[i]![0]) * a.n[i]![0] + (b.y - a.v[i]![1]) * a.n[i]![1];
    if (d > best) { best = d; side = i; }
  }
  if (best > b.r) return null;
  const p = a.v[side]!, q = a.v[(side + 1) % a.v.length]!, ex = q[0] - p[0], ey = q[1] - p[1];
  const t = ((b.x - p[0]) * ex + (b.y - p[1]) * ey) / (ex * ex + ey * ey);
  let n: Point = [a.n[side]![0], a.n[side]![1]], d = best;
  if (best > 0 && (t < 0 || t > 1)) {
    const corner = t < 0 ? p : q, dx = b.x - corner[0], dy = b.y - corner[1];
    d = Math.hypot(dx, dy);
    if (d >= b.r) return null;
    n = [dx / d, dy / d];
  }
  return { n, at: [[b.x - n[0] * b.r, b.y - n[1] * b.r, b.r - d]] };
}

function bothSided(a: Sided, b: Sided): Touch | null {
  const [da, ia] = leastBehind(a, b);
  if (da > 0) return null;
  const [db, ib] = leastBehind(b, a);
  if (db > 0) return null;
  const flip = db > da + 0.5, ref = flip ? b : a, other = flip ? a : b, i = flip ? ib : ia;
  const n = ref.n[i]!, p = ref.v[i]!, q = ref.v[(i + 1) % ref.v.length]!, tx = -n[1], ty = n[0];
  let least = 1e9, k = 0;
  for (let j = 0; j < other.n.length; j++) {
    const d = other.n[j]![0] * n[0] + other.n[j]![1] * n[1];
    if (d < least) { least = d; k = j; }
  }
  const along = (v: Point) => v[0] * tx + v[1] * ty;
  const lo = Math.min(along(p), along(q)), hi = Math.max(along(p), along(q));
  const c0 = other.v[k]!, c1 = other.v[(k + 1) % other.v.length]!, s0 = along(c0), s1 = along(c1);
  const at: Touch['at'] = [];
  for (const s of [Math.max(lo, Math.min(hi, s0)), Math.max(lo, Math.min(hi, s1))]) {
    const f = Math.abs(s1 - s0) < 1e-6 ? 0 : Math.max(0, Math.min(1, (s - s0) / (s1 - s0)));
    const x = c0[0] + (c1[0] - c0[0]) * f, y = c0[1] + (c1[1] - c0[1]) * f;
    const depth = -((x - p[0]) * n[0] + (y - p[1]) * n[1]);
    if (depth > 0) at.push([x, y, depth]);
  }
  return at.length ? { n: flip ? [-n[0], -n[1]] : [n[0], n[1]], at } : null;
}

export function touch(a: Outline, b: Outline): Touch | null {
  if (a.round) {
    if (b.round) return discs(a, b);
    const t = sidedAndDisc(b, a);
    return t && { n: [-t.n[0], -t.n[1]], at: t.at };
  }
  return b.round ? sidedAndDisc(a, b) : bothSided(a, b);
}
