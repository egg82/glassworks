import { takeLying } from '../rules/breaking/lying.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass, World } from '../rules/world.ts';
import { drawn, lasting } from './drift.ts';
import { placeOn, type Pose } from './pose.ts';

/** It comes along the floor in this share of the time that shards take, and leaps onto the heap. Seconds that takes, how high it goes on the way, how far it tips over, and how small it is at the end. */
const COMES = 0.75, LEAP = { lasts: 0.24, high: 130, tips: 1.3, small: 0.8 } as const;

/** Glass that goes along together: where its middle is, how far to each side it reaches, and how long it has been on its way. */
interface Load { parts: { glass: Glass; at: Pose }[]; from: number; x: number; y: number; gone: number; leap: { x: number; y: number; part: number } | null }

const reachOf = (g: Glass): number => SHAPES[g.kind].reach * 0.7;

/** Unbroken glass on the floor that goes to the heap. It is out of the rules' hands from the moment it is taken. */
export class Carried {
  private loads: Load[] = [];
  private to: readonly [number, number] = [0, 0];
  private calm: () => boolean;

  constructor(calm: () => boolean) { this.calm = calm; }

  get empty(): boolean { return !this.loads.length; }

  /** Takes what lies past `front`, each after its `wait`. */
  take(world: World, front: number, wait: (x: number) => number = () => 0): void {
    for (const all of takeLying(world, g => g.x > front)) {
      const l = load(all);
      l.gone = -wait(l.x);
      this.loads.push(l);
    }
  }

  /** Moves all of it to the heap, whose top is at `to`. Returns each piece that has just come down there. */
  advance(seconds: number, to: readonly [number, number]): Glass[] {
    this.to = to;
    for (const l of this.loads) {
      if (l.leap) {
        l.leap.part += seconds / LEAP.lasts;
        continue;
      }
      if ((l.gone += seconds) <= 0) continue;
      const part = l.gone / (lasting(l.from) * COMES);
      if (!this.calm()) l.x = l.from + (to[0] - l.from) * drawn(part);
      if (part >= 1 || this.calm()) l.leap = { x: l.x, y: l.y, part: 0 };
    }
    const gone = this.loads.filter(l => l.leap && l.leap.part >= 1);
    this.loads = this.loads.filter(l => !gone.includes(l));
    return gone.flatMap(l => l.parts.map(p => p.glass));
  }

  /** All of it as it is to be drawn now. */
  poses(): (readonly [Glass, Pose])[] {
    return this.loads.flatMap(l => {
      const on = this.calm() ? heldStill(l) : held(l, this.to), size = on.size ?? 1;
      return l.parts.map(({ glass, at }) => {
        const [x, y] = placeOn(on, at.x, at.y);
        return [glass, { x, y, a: at.a + on.a, size }] as const;
      });
    });
  }
}

function load(all: Glass[]): Load {
  const lo = Math.min(...all.map(g => g.x - reachOf(g))), hi = Math.max(...all.map(g => g.x + reachOf(g))), x = (lo + hi) / 2, y = all.reduce((t, g) => t + g.y, 0) / all.length;
  return { parts: all.map(glass => ({ glass, at: { x: glass.x - x, y: glass.y - y, a: glass.a } })), from: x, x, y, gone: 0, leap: null };
}

/** With reduced motion it neither rocks nor leaps, and dwindles where it is. */
const heldStill = ({ x, y, leap }: Load): Pose => (leap ? { x: leap.x, y: leap.y, a: 0, size: Math.max(0, 1 - leap.part) } : { x, y, a: 0 });

/** How the whole load is held. On its way it rocks a little. */
function held({ from, x, y, leap }: Load, [mx, my]: readonly [number, number]): Pose {
  if (!leap) return { x, y, a: Math.sin((x - from) * 0.02) * 0.08 };
  const u = Math.min(1, leap.part);
  return { x: leap.x + (mx - leap.x) * u, y: leap.y + (my - leap.y) * u - LEAP.high * 4 * u * (1 - u), a: LEAP.tips * u * u, size: 1 - (1 - LEAP.small) * u };
}
