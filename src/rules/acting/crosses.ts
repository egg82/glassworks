import type { Outline } from '../moving/outline.ts';
import type { Point } from '../world.ts';

/** Whether a straight stretch passes over an outline. */
export function crosses(o: Outline, [ax, ay]: Point, [bx, by]: Point): boolean {
  const dx = bx - ax, dy = by - ay;
  if (o.round) {
    const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + dx * t - o.x, ay + dy * t - o.y) <= o.r;
  }
  /** The share of the stretch that is inside every side so far. */
  let from = 0, to = 1;
  for (let i = 0; i < o.v.length; i++) {
    const [nx, ny] = o.n[i]!, out = (ax - o.v[i]![0]) * nx + (ay - o.v[i]![1]) * ny, along = dx * nx + dy * ny;
    if (!along) {
      if (out > 0) return false;
      continue;
    }
    if (along < 0) from = Math.max(from, -out / along);
    else to = Math.min(to, -out / along);
    if (from > to) return false;
  }
  return true;
}
