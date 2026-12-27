import type { Point } from '../world.ts';

/** A convex outline: corners in order, each with the outward direction of the side that follows it. Or a disc. */
export type Outline =
  | { round: false; v: Point[]; n: Point[] }
  | { round: true; x: number; y: number; r: number };

export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain: Point[] = [];
  const add = (p: Point, least: number) => {
    while (chain.length >= least && turn(chain.at(-2)!, chain.at(-1)!, p) <= 0) chain.pop();
    chain.push(p);
  };
  for (const p of sorted) add(p, 2);
  const least = chain.length + 1;
  for (const p of sorted.slice(0, -1).reverse()) add(p, least);
  chain.pop();
  return chain;
}

/** An outline with its directions worked out. */
export function convex(points: Point[]): Outline {
  const out: Outline = { round: false, v: points, n: points.map((): Point => [0, 0]) };
  face(out);
  return out;
}

export const copyOutline = (o: Outline): Outline =>
  o.round ? { ...o } : { round: false, v: o.v.map((p): Point => [...p]), n: o.n.map((p): Point => [...p]) };

function face(o: { v: Point[]; n: Point[] }): void {
  for (let j = 0; j < o.v.length; j++) {
    const a = o.v[j]!, b = o.v[(j + 1) % o.v.length]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    o.n[j]![0] = dy / l;
    o.n[j]![1] = -dx / l;
  }
}

/** Moves `own`, given in a body's frame, to where the body is, writing into `into`. */
export function place(own: Outline[], into: Outline[], at: { x: number; y: number; a: number }): void {
  const c = Math.cos(at.a), s = Math.sin(at.a);
  own.forEach((q, i) => {
    const w = into[i]!;
    if (q.round || w.round) {
      if (!q.round || !w.round) return;
      w.x = at.x + q.x * c - q.y * s;
      w.y = at.y + q.x * s + q.y * c;
      return;
    }
    q.v.forEach((p, j) => {
      w.v[j]![0] = at.x + p[0] * c - p[1] * s;
      w.v[j]![1] = at.y + p[0] * s + p[1] * c;
    });
    face(w);
  });
}

/** Whether a place in the room lies inside an outline that has been moved there. */
export const holds = (o: Outline, x: number, y: number): boolean =>
  o.round ? Math.hypot(x - o.x, y - o.y) <= o.r : o.v.every((p, i) => (x - p[0]) * o.n[i]![0] + (y - p[1]) * o.n[i]![1] <= 0);
