import { CRACKS } from '../../data/cracks.ts';
import { between, roll, type Dice } from '../random.ts';
import type { Point } from '../world.ts';
import { glassBeside, isOpen, nearestCorner, otherEnd, type Mesh, type Region } from './mesh.ts';

/** Where a crack would like to go: straight facets with small kinks, until it is spent or leaves the glass. */
export function wander(dice: Dice, region: Region, from: Point, heading: number, length: number, size: number, stride: number): Point[] {
  const out: Point[] = [from], curl = (roll(dice) - 0.5) * 0.9;
  let [x, y] = from, left = length, facet = 0, h = heading;
  while (left > 0) {
    if (facet <= 0) {
      facet = between(dice, ...CRACKS.facet) * size;
      if (out.length > 1) h += (roll(dice) - 0.5) * CRACKS.kink + (curl * facet) / size;
    }
    const go = Math.min(stride, left);
    x += Math.cos(h) * go;
    y += Math.sin(h) * go;
    left -= go;
    facet -= go;
    out.push([x, y]);
    if (!region.inside(x, y)) break;
  }
  return out;
}

/** How near a corner is to a wished-for line, where, and how far along. */
interface Near { off: number; x: number; y: number; along: number }

/** The mesh corners close to the line. */
function hugging(mesh: Mesh, line: Point[]): Map<number, Near> {
  const reach = mesh.spacing * 1.3, most = reach * reach, near = new Map<number, Near>();
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const [x, y] of line) {
    left = Math.min(left, x - reach); right = Math.max(right, x + reach);
    top = Math.min(top, y - reach); bottom = Math.max(bottom, y + reach);
  }
  mesh.corners.forEach((c, i) => {
    if (c.x < left || c.x > right || c.y < top || c.y > bottom) return;
    let best = most, at = -1;
    for (let k = 0; k < line.length; k++) {
      const dx = c.x - line[k]![0], dy = c.y - line[k]![1], d = dx * dx + dy * dy;
      if (d < best) { best = d; at = k; }
    }
    if (at >= 0) near.set(i, { off: best / (mesh.spacing * mesh.spacing), x: line[at]![0], y: line[at]![1], along: at / (line.length - 1) });
  });
  return near;
}

/**
 * The cheapest walk along the mesh that stays close to the line. A corner that a crack or the edge already reaches can be
 * walked to and never through, so where one lies across the way, the walk ends there.
 */
function walk(mesh: Mesh, near: Map<number, Near>, start: number, end: number, leastAlong: number): number[] {
  const cost = new Map([[start, 0]]), via = new Map<number, number>(), waiting = new Set([start]), stops: number[] = [];
  let furthest = start;
  const along = (c: number) => near.get(c)?.along ?? 0;
  while (waiting.size && !stops.includes(end)) {
    let at = -1, least = Infinity;
    for (const c of waiting) if (cost.get(c)! < least) { least = cost.get(c)!; at = c; }
    waiting.delete(at);
    if (at === end || (at !== start && isOpen(mesh, at))) { stops.push(at); continue; }
    if (along(at) > along(furthest)) furthest = at;
    const a = mesh.corners[at]!;
    for (const k of a.sides) {
      const s = mesh.sides[k]!, to = otherEnd(s, at), off = to === end ? 0 : near.get(to)?.off;
      if (off === undefined || s.cut || glassBeside(mesh, s) === 0) continue;
      const b = mesh.corners[to]!, total = least + Math.hypot(a.x - b.x, a.y - b.y) * (1 + 7 * off) + mesh.spacing * 0.02;
      if (total < (cost.get(to) ?? Infinity) - 1e-9) { cost.set(to, total); via.set(to, at); waiting.add(to); }
    }
  }
  const crossing = stops.filter(c => c !== end && along(c) > leastAlong).sort((p, q) => along(p) - along(q))[0];
  const last = stops.includes(end) ? end : crossing ?? furthest, path = [last];
  while (path[0] !== start) path.unshift(via.get(path[0]!)!);
  return path;
}

/** Pulls the corners it walked toward the line, so a crack has clean faces and not a honeycomb's. */
function straighten(mesh: Mesh, near: Map<number, Near>, path: number[]): void {
  const most = mesh.spacing * 0.44;
  for (const i of path.slice(1)) {
    const c = mesh.corners[i]!, to = near.get(i);
    if (!to || c.sides.some(k => mesh.sides[k]!.cut)) continue;
    const dx = (to.x - c.homeX) * 0.92, dy = (to.y - c.homeY) * 0.92, k = Math.min(1, most / (Math.hypot(dx, dy) || 1));
    c.x = c.homeX + dx * k;
    c.y = c.homeY + dy * k;
  }
}

/** Cuts the mesh along a line. It stops where it meets another crack or the edge. Returns the corners it went through. */
export function cutAlong(mesh: Mesh, line: Point[], start: number, end = nearestCorner(mesh, ...line.at(-1)!)): number[] {
  if (start < 0 || end < 0 || start === end) return [];
  const near = hugging(mesh, line), [x, y] = line[0]!, [ex, ey] = line.at(-1)!;
  const path = walk(mesh, near, start, end, Math.min(0.8, (mesh.spacing * 1.8) / (Math.hypot(ex - x, ey - y) || 1)));
  straighten(mesh, near, path);
  for (let i = 1; i < path.length; i++) {
    const k = mesh.corners[path[i - 1]!]!.sides.find(q => otherEnd(mesh.sides[q]!, path[i - 1]!) === path[i]);
    if (k !== undefined) mesh.sides[k]!.cut = true;
  }
  return path;
}
