import { FURNACE } from '../data/light.ts';
import { PLAY } from '../data/room.ts';
import { takeLying } from '../rules/breaking/lying.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass, World } from '../rules/world.ts';
import type { Bed } from './bed.ts';
import { drawn, lasting } from './drift.ts';
import { placeOn, type Pose } from './pose.ts';
import { onSide } from './shaders/sides.ts';

/** How far up the heap a piece rides, as a share of its height there. */
const RIDES = 0.6;
/** It goes into the fire from here. Seconds that takes, how high it goes on the way, how far it tips over, and how small it is at the end. */
const LEAP = { from: PLAY.width - 110, lasts: 0.32, high: 110, tips: 1.3, small: 0.6 } as const;

/** Glass that goes along together: where its middle is, how far to each side it reaches, and how long it has been on its way. */
interface Load { parts: { glass: Glass; at: Pose }[]; from: number; x: number; y: number; lift: number; gone: number; leap: { x: number; y: number; part: number } | null }

const reachOf = (g: Glass): number => SHAPES[g.kind].reach * 0.7;
const mouth = () => onSide(1, FURNACE.far, FURNACE.foot - 70);

/** Unbroken glass on the floor that the furnace draws in. It is out of the rules' hands from the moment it is taken. */
export class Carried {
  private loads: Load[] = [];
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

  /** Moves all of it. Returns where each piece is that has just gone into the fire. */
  advance(seconds: number, bed: Bed): (readonly [number, number])[] {
    for (const l of this.loads) {
      if (l.leap) {
        l.leap.part += seconds / LEAP.lasts;
        continue;
      }
      if ((l.gone += seconds) <= 0) continue;
      const part = l.gone / lasting(l.from), to = Math.max(l.from, LEAP.from);
      if (!this.calm()) l.x = l.from + (to - l.from) * drawn(part);
      l.lift = Math.max(l.lift, Math.min(1, part * 2) * RIDES * bed.at(l.x) * Number(l.x > PLAY.width * 0.75));
      if (part >= 1 || this.calm()) l.leap = { x: l.x, y: l.y - l.lift, part: 0 };
    }
    const gone = this.loads.filter(l => l.leap && l.leap.part >= 1);
    this.loads = this.loads.filter(l => !gone.includes(l));
    return gone.map(mouth);
  }

  /** All of it as it is to be drawn now. */
  poses(): (readonly [Glass, Pose])[] {
    return this.loads.flatMap(l => {
      const on = this.calm() ? heldStill(l) : held(l), size = on.size ?? 1;
      return l.parts.map(({ glass, at }) => {
        const [x, y] = placeOn(on, at.x, at.y);
        return [glass, { x, y, a: at.a + on.a, size }] as const;
      });
    });
  }
}

function load(all: Glass[]): Load {
  const lo = Math.min(...all.map(g => g.x - reachOf(g))), hi = Math.max(...all.map(g => g.x + reachOf(g))), x = (lo + hi) / 2, y = all.reduce((t, g) => t + g.y, 0) / all.length;
  return { parts: all.map(glass => ({ glass, at: { x: glass.x - x, y: glass.y - y, a: glass.a } })), from: x, x, y, lift: 0, gone: 0, leap: null };
}

/** With reduced motion it neither rocks nor leaps, and dwindles where it is as it goes into the fire. */
const heldStill = ({ x, y, lift, leap }: Load): Pose => (leap ? { x: leap.x, y: leap.y, a: 0, size: Math.max(0, 1 - leap.part) } : { x, y: y - lift, a: 0 });

/** How the whole load is held. On its way it rocks a little. */
function held({ from, x, y, lift, leap }: Load): Pose {
  if (!leap) return { x, y: y - lift, a: Math.sin((x - from) * 0.02) * 0.08 };
  const u = Math.min(1, leap.part), [mx, my] = mouth();
  return { x: leap.x + (mx - leap.x) * u, y: leap.y + (my - leap.y) * u - LEAP.high * 4 * u * (1 - u), a: LEAP.tips * u * u, size: (1 - (1 - LEAP.small) * u) * Math.min(1, (1 - u) * 5) };
}
