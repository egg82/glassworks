import { GLASS } from '../data/glass.ts';
import { GRAVITY } from '../data/motion.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { End, Glass, Mass, Point, World } from '../rules/world.ts';
import { endOf } from './pose.ts';
import { COLOUR, type Props } from './props.ts';
import type { Flame } from './shared.ts';
import type { Sparks } from './sparks.ts';

interface Bead { x: number; y: number; vx: number; vy: number }
/** What is left of a rope on one side of where it parted: beads on a string, from what it is tied to out to its loose end. */
interface Tail { end: End; tied: boolean; beads: Bead[]; age: number; burnt: boolean; thick: boolean; wire: boolean; lit: number; drawn: number }

const BETWEEN = 20, PASSES = 7, LONGEST_STEP = 1 / 120, MOST = 90;
/** How fast the furnace draws in a rope on the floor at first, and how much faster each second. */
const DRAWN = { from: 500, more: 6500 } as const;
/** Seconds a loose end burns for, and how many beads the fire eats its way along. */
const BURNS = 1.75, EATS = 4.5, EATS_PER_SECOND = 3.6;
/** Seconds in which an end that has lost its place among the room's lights goes dark, or gains one. */
const FADES = 0.2;

const isThick = (m: Mass | null) => !!m && 'kind' in m && GLASS[(m as Glass).kind].class === 'thick';

function beadsAlong(path: Point[]): Bead[] {
  const out: Bead[] = [];
  let next = 0, gone = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!, [bx, by] = path[i]!, long = Math.hypot(bx - ax, by - ay);
    for (; next <= gone + long; next += BETWEEN) {
      const f = long ? (next - gone) / long : 0;
      out.push({ x: ax + (bx - ax) * f, y: ay + (by - ay) * f, vx: 0, vy: 0 });
    }
    gone += long;
  }
  return out;
}

/** The parted ropes. Their loose ends whip back, burn for a moment, and hang charred. Only for looks. */
export class Tails {
  private all: Tail[] = [];

  clear(): void { this.all = []; }

  /** The furnace draws in what lies on the floor past `front` and hangs from nothing. With null, all that lies there is gone. */
  pull(front: number | null, seconds: number): void {
    const lies = (b: Bead) => b.y > FLOOR - 6;
    if (front === null) this.all = this.all.filter(t => t.tied || !t.beads.some(lies));
    else for (const t of this.all) {
      if (t.tied || !t.beads.some(b => lies(b) && b.x > front)) continue;
      t.drawn += seconds;
      for (const b of t.beads) if (lies(b)) b.x = Math.min(PLAY.width + 90, b.x + (DRAWN.from + DRAWN.more * t.drawn) * seconds);
    }
    this.all = this.all.filter(t => t.tied || !t.beads.every(b => b.x >= PLAY.width + 90));
  }

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type !== 'parted') continue;
      const wire = !!e.rope.wire;
      this.add(e.rope.a, [...e.path.slice(0, e.segment), [e.x, e.y]], e.burnt, wire);
      this.add(e.rope.b, [...e.path.slice(e.segment).reverse(), [e.x, e.y]], e.burnt, wire);
    }
  }

  private add(end: End, path: Point[], burnt: boolean, wire: boolean): void {
    const beads = beadsAlong(path), last = beads.at(-1), before = beads.at(-2);
    if (!last || !before) return;
    // The pull goes out of it, so the end jumps back along itself and a little across.
    const long = Math.hypot(before.x - last.x, before.y - last.y) || 1, aside = (Math.random() - 0.5) * 260;
    beads.forEach((b, i) => {
      const f = (i / (beads.length - 1)) ** 2;
      b.vx = (((before.x - last.x) / long) * 420 + aside) * f;
      b.vy = ((before.y - last.y) / long) * 420 * f;
    });
    this.all.push({ end, tied: true, beads, age: 0, burnt, thick: isThick(end.on), wire, lit: burnt ? 1 : 0, drawn: 0 });
    if (this.all.length > MOST) this.all.shift();
  }

  advance(dt: number, world: World, part: number, sparks: Sparks): void {
    // The room stands frozen for a moment after a hard hit, and a step of no time has no speeds.
    if (!dt) return;
    const there = new Set<Mass>([...world.glass, ...world.knots, ...world.racks]), steps = Math.max(1, Math.ceil(dt / LONGEST_STEP));
    for (const t of this.all) {
      t.tied = !t.end.on || there.has(t.end.on);
      const from = t.beads[0]!, to = t.tied ? endOf(t.end, part) : null, start: Point = [from.x, from.y];
      for (let i = 1; i <= steps; i++) swing(t, to && [start[0] + (to[0] - start[0]) * (i / steps), start[1] + (to[1] - start[1]) * (i / steps)], dt / steps);
      t.age += dt;
      if (t.burnt && t.age < BURNS && Math.random() < dt * 9) {
        const [x, y] = this.along(t, Math.random() * this.eaten(t));
        sparks.embers(x, y, 1, 40);
      }
    }
  }

  private eaten(t: Tail): number { return t.burnt ? Math.min(EATS, t.age * EATS_PER_SECOND) : 0; }

  /** The place some beads back from the loose end. */
  private along(t: Tail, back: number): Point {
    const last = t.beads.length - 1, q = Math.max(0, Math.min(last - 0.001, last - back)), i = Math.floor(q), a = t.beads[i]!, b = t.beads[i + 1]!;
    return [a.x + (b.x - a.x) * (q - i), a.y + (b.y - a.y) * (q - i)];
  }

  draw(props: Props): void {
    for (const t of this.all) {
      const w = t.thick ? 3 : 1.8, last = t.beads.length - 1;
      for (let i = 1; i <= last; i++) {
        const a = t.beads[i - 1]!, b = t.beads[i]!;
        if (t.wire) { props.wire(a.x, a.y, b.x, b.y); continue; }
        const burnt = Math.max(0, Math.min(1, i - (last - this.eaten(t)) + 0.5)), { rope, char } = COLOUR;
        props.bar(a.x, a.y, b.x, b.y, w * (1 - burnt * 0.35), [0, 1, 2].map(k => rope[k]! + (char[k]! - rope[k]!) * burnt) as [number, number, number], 'rope');
      }
    }
  }

  /** The small flames on burning ends, drawn over the glass. */
  drawFlames(props: Props): void {
    for (const t of this.all) {
      if (!t.burnt || t.age > BURNS + 0.25) continue;
      const life = Math.max(0, 1 - t.age / BURNS), front = this.eaten(t), [gx, gy] = this.along(t, front * 0.6), [ex, ey] = this.along(t, 0);
      props.glow(gx, gy, 60, COLOUR.flame, 0.3 * life);
      for (let i = 0; i < 4 && life > 0.02; i++) {
        const [x, y] = this.along(t, (front * i) / 3), size = (8 + 13 * Math.min(1, t.age * 9)) * Math.sqrt(life) * (i === 3 ? 1 : 0.62 + 0.2 * Math.sin(i * 7));
        props.flame(x, y + 5, size, i * 1.7 + x * 0.001);
      }
      props.glow(ex, ey, 12, [1, 0.35, 0.08], 0.9 * Math.max(0, 1 - t.age / (BURNS + 0.25)));
    }
  }

  /** The light of the newest burning ends, as far as there is room for them. One that loses its place fades. */
  lights(room: number, dt: number): Flame[] {
    const burning = this.all.filter(t => t.burnt && t.age < BURNS).reverse();
    burning.forEach((t, i) => { t.lit = Math.max(0, Math.min(1, t.lit + (i < room ? dt : -dt) / FADES)); });
    return burning.filter(t => t.lit > 0).slice(0, room).map(t => {
      const [x, y] = this.along(t, this.eaten(t) * 0.6);
      return { x, y, strength: 0.5 * t.lit * (1 - t.age / BURNS) };
    });
  }
}

/** One short step: every bead falls, then the string is pulled back to its length. */
function swing({ beads, tied, end }: Tail, at: Point | null, dt: number): void {
  const slows = Math.exp(-dt * (end.on ? 1.1 : 1.6)), was = beads.map((b): Point => [b.x, b.y]);
  for (const b of beads) {
    b.vy += GRAVITY * dt;
    b.vx *= slows; b.vy *= slows;
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  for (let k = 0; k < PASSES; k++) {
    if (at) [beads[0]!.x, beads[0]!.y] = at;
    for (let i = 1; i < beads.length; i++) {
      const a = beads[i - 1]!, b = beads[i]!, dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy) || 1;
      if (long <= BETWEEN) continue;
      const over = (long - BETWEEN) / long, share = tied && i === 1 ? 1 : 0.5;
      a.x += dx * over * (1 - share); a.y += dy * over * (1 - share);
      b.x -= dx * over * share; b.y -= dy * over * share;
    }
  }
  beads.forEach((b, i) => {
    const w = was[i]!;
    if (b.y > FLOOR - 3) { b.y = FLOOR - 3; w[0] += (b.x - w[0]) * 0.8; }
    b.vx = (b.x - w[0]) / dt; b.vy = (b.y - w[1]) / dt;
  });
}
