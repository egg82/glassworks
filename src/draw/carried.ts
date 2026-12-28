import { FURNACE } from '../data/light.ts';
import { PLAY } from '../data/room.ts';
import { takeLying } from '../rules/breaking/lying.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass, World } from '../rules/world.ts';
import type { Bed } from './bed.ts';
import { placeOn, type Pose } from './pose.ts';
import { onSide } from './shaders/sides.ts';

/** How far up the heap a piece rides, as a share of its height there, how fast it gets up, and how far behind the front it has got there. */
const RIDES = 0.6, CLIMBS = 260, UP = 160;
/** How fast a piece gives way to another that the front has reached, in play units a second. */
const YIELDS = 700;
/** It goes into the fire from here, or once this much of the heap has gone. */
const LEAPS = { from: PLAY.width - 110, part: 0.3 } as const;
/** Seconds that takes, how high it goes on the way, how far it tips over, and how small it is at the end. */
const LEAP = { lasts: 0.45, high: 110, tips: 1.3, small: 0.6 } as const;

/** Glass that goes along together: where its middle is, how far that is ahead of the heap's front, and how wide it is to each side. */
interface Load { parts: { glass: Glass; at: Pose }[]; x: number; y: number; lift: number; ahead: number; half: number; goes: boolean; leap: { x: number; y: number; part: number } | null }

/** Where the heap is: the hand, the front, and how much of it has gone into the fire. */
export interface Reach { at: number; front: number; part: number }

const reachOf = (g: Glass): number => SHAPES[g.kind].reach * 0.7;
const mouth = () => onSide(1, FURNACE.far, FURNACE.foot - 70);

/** Unbroken glass that a push takes along on the floor. It is out of the rules' hands from the moment the heap gets to it. */
export class Carried {
  private loads: Load[] = [];
  private was = Infinity;
  private calm: () => boolean;

  constructor(calm: () => boolean) { this.calm = calm; }

  /** A push begins with the hand here. */
  begin(at: number): void {
    this.was = at;
    this.stay();
  }

  /** What hasn't leapt by now stays where it is. */
  stay(): void { for (const l of this.loads) l.goes = false; }

  /** The room has been hung again. What is on its way into the fire still gets there. */
  clear(): void { this.loads = this.loads.filter(l => l.goes || l.leap); }

  /** Takes along what the heap has reached since the last call, and moves all of it. */
  push(world: World, { at, front, part }: Reach, bed: Bed, seconds: number): void {
    const behind = this.was - 30, reached = (x: number, half: number) => x > behind && x - half <= front;
    this.was = at;
    for (const all of takeLying(world, g => reached(g.x, reachOf(g)))) this.loads.push(load(all));
    for (const l of this.loads) {
      if (l.goes || l.leap || !reached(l.x, l.half)) continue;
      l.goes = true;
      l.ahead = l.x - front;
    }
    let free = Infinity;
    for (const l of this.loads.filter(l => l.goes && !l.leap).sort((a, b) => b.ahead - a.ahead)) {
      l.ahead = Math.max(Math.min(l.ahead, free - l.half), l.ahead - YIELDS * seconds, at - front + l.half);
      free = l.ahead - l.half;
      l.x = Math.max(l.x, front + l.ahead);
      const up = RIDES * bed.at(l.x) * Math.max(0, Math.min(1, (front - l.x) / UP));
      l.lift += Math.max(-CLIMBS * seconds, Math.min(CLIMBS * seconds, up - l.lift));
      if (l.x > LEAPS.from || part > LEAPS.part) l.leap = { x: l.x, y: l.y - l.lift, part: 0 };
    }
  }

  /** Lets what has leapt fly on. Returns where each piece is that has just gone into the fire. */
  advance(seconds: number): (readonly [number, number])[] {
    for (const l of this.loads) if (l.leap) l.leap.part += seconds / LEAP.lasts;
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
  return { parts: all.map(glass => ({ glass, at: { x: glass.x - x, y: glass.y - y, a: glass.a } })), x, y, lift: 0, ahead: 0, half: (hi - lo) / 2, goes: false, leap: null };
}

/** With reduced motion it neither rocks nor leaps, and dwindles where it is as it goes into the fire. */
const heldStill = ({ x, y, lift, leap }: Load): Pose => (leap ? { x: leap.x, y: leap.y, a: 0, size: Math.max(0, 1 - leap.part) } : { x, y: y - lift, a: 0 });

/** How the whole load is held. On its way it rocks a little. */
function held({ x, y, lift, goes, leap }: Load): Pose {
  if (!leap) return { x, y: y - lift, a: goes ? Math.sin(x * 0.025) * 0.06 : 0 };
  const u = Math.min(1, leap.part), [mx, my] = mouth();
  return { x: leap.x + (mx - leap.x) * u, y: leap.y + (my - leap.y) * u - LEAP.high * 4 * u * (1 - u), a: LEAP.tips * u * u, size: (1 - (1 - LEAP.small) * u) * Math.min(1, (1 - u) * 5) };
}
