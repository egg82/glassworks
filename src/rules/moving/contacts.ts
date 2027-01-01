import { SURFACE } from '../../data/motion.ts';
import { hit } from '../breaking/hit.ts';
import type { Ball, Glass, Mass, Point, World } from '../world.ts';
import { isSmashing, smash } from './smash.ts';
import type { Touch } from './touch.ts';

/** The part of a body the solver pushes on. The room itself is one that never gives. */
type Pushed = Pick<Mass, 'x' | 'y' | 'vx' | 'vy' | 'w' | 'im' | 'ii'>;

/** One place where two things press on each other, for one step. */
export interface Contact {
  a: Pushed; b: Pushed; n: Point;
  ax: number; ay: number; bx: number; by: number;
  turnA: number; turnB: number; gripA: number; gripB: number;
  massN: number; massT: number;
  mu: number; bounce: number; depth: number; share: number;
  /** Pushed so far, and dragged so far. */
  j: number; f: number;
}

export const room = (): Pushed => ({ x: 0, y: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0 });

/** How fast `a` closes on `b` at a place. */
const closing = (a: Pushed, b: Pushed, n: Point, x: number, y: number) =>
  (a.vx - a.w * (y - a.y) - b.vx + b.w * (y - b.y)) * n[0] + (a.vy + a.w * (x - a.x) - b.vy - b.w * (x - b.x)) * n[1];

/** Glass that gives way takes the whole blow, and hands on only a little of it. */
function shareBlow(a: Pushed, b: Pushed, n: Point, j: number, aGoes: boolean, bGoes: boolean): void {
  const forA = j * a.im * (aGoes ? 1.12 : 0.3), forB = j * b.im * (bGoes ? 1.12 : 0.3);
  a.vx -= n[0] * forA; a.vy -= n[1] * forA;
  b.vx += n[0] * forB; b.vy += n[1] * forB;
}

/** Two things have met: see what the blow does to them, and keep them apart if both live. A part of the room that moves is given as `b`, with its speed. */
export function meet(world: World, list: Contact[], a: Glass, other: Glass | Ball | null, t: Touch, on: keyof typeof SURFACE, b: Pushed = other ?? room()): void {
  const { n } = t, { passes } = SURFACE[on];
  if (other && !other.steel && isSmashing(a)) return smash(world, a, other, t.at[0]!);
  if (other && !other.steel && isSmashing(other)) return smash(world, other, a, t.at[0]!);
  if (other && !other.steel) world.touching.push([a, other]);
  let speed = 0, hx = 0, hy = 0;
  for (const [x, y] of t.at) {
    const v = closing(a, b, n, x, y);
    if (v >= speed) { speed = v; hx = x; hy = y; }
  }
  if (speed > 60) world.events.push({ type: 'knock', speed, x: hx, y: hy, a, b: other });
  if (speed > 25) {
    const forA = a.gim, forB = other?.gim ?? 0, all = speed / (forA + forB), j = speed / (a.im + b.im);
    const aGoes = hit(world, a, { speed: all * forA * passes, x: hx, y: hy, by: on });
    const bGoes = !!other && !other.steel && hit(world, other, { speed: all * forB * passes, x: hx, y: hy, by: on });
    if (aGoes || bGoes) return shareBlow(a, b, n, j, aGoes, bGoes);
  }
  press(list, a, b, t, on);
}

/** Adds what the solver needs to keep two things apart. */
export function press(list: Contact[], a: Pushed, b: Pushed, t: Touch, on: keyof typeof SURFACE): void {
  const { n } = t, { e, mu } = SURFACE[on];
  for (const [x, y, depth] of t.at) {
    const ax = x - a.x, ay = y - a.y, bx = x - b.x, by = y - b.y, tx = -n[1], ty = n[0];
    const turnA = ax * n[1] - ay * n[0], turnB = bx * n[1] - by * n[0];
    const gripA = ax * ty - ay * tx, gripB = bx * ty - by * tx;
    const v = closing(a, b, n, x, y);
    list.push({
      a, b, n, ax, ay, bx, by, turnA, turnB, gripA, gripB,
      massN: 1 / (a.im + b.im + a.ii * turnA * turnA + b.ii * turnB * turnB),
      massT: 1 / (a.im + b.im + a.ii * gripA * gripA + b.ii * gripB * gripB),
      mu, bounce: v > 90 ? v * e : 0, depth, share: t.at.length, j: 0, f: 0,
    });
  }
}

/** One pass: no contact may close, and none may slide faster than its grip allows. */
export function pushApart(c: Contact): void {
  const { a, b, n } = c;
  let rx = a.vx - a.w * c.ay - b.vx + b.w * c.by, ry = a.vy + a.w * c.ax - b.vy - b.w * c.bx;
  let j = Math.max(0, c.j + (rx * n[0] + ry * n[1] + c.bounce) * c.massN), d = j - c.j;
  c.j = j;
  a.vx -= n[0] * d * a.im; a.vy -= n[1] * d * a.im; a.w -= c.turnA * d * a.ii;
  b.vx += n[0] * d * b.im; b.vy += n[1] * d * b.im; b.w += c.turnB * d * b.ii;
  rx = a.vx - a.w * c.ay - b.vx + b.w * c.by;
  ry = a.vy + a.w * c.ax - b.vy - b.w * c.bx;
  j = Math.max(-c.mu * c.j, Math.min(c.mu * c.j, c.f + (rx * -n[1] + ry * n[0]) * c.massT));
  d = j - c.f;
  c.f = j;
  a.vx += n[1] * d * a.im; a.vy -= n[0] * d * a.im; a.w -= c.gripA * d * a.ii;
  b.vx -= n[1] * d * b.im; b.vy += n[0] * d * b.im; b.w += c.gripB * d * b.ii;
}

/** What still overlaps after the step is eased apart, a little at a time. */
export function easeApart(c: Contact): void {
  const { a, b, n } = c, d = (Math.min(8, Math.max(0, c.depth - 0.6)) * 0.5) / c.share, s = a.im + b.im;
  if (d <= 0 || !s) return;
  a.x -= (n[0] * d * a.im) / s; a.y -= (n[1] * d * a.im) / s;
  b.x += (n[0] * d * b.im) / s; b.y += (n[1] * d * b.im) / s;
}
