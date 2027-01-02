import { FLOOR } from '../data/room.ts';
import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Glass, Point, World } from '../rules/world.ts';
import { placeOn, poseOf, type Pose } from './pose.ts';
import type { Props } from './props.ts';

const FOAM: Rgb = [0.93, 0.87, 0.82], BUBBLE: Rgb = [1, 0.93, 0.9], CORK: Rgb = [0.5, 0.31, 0.16];
/** Blobs of foam a second behind a bottle, and those of its burst; both with reduced motion as well. */
const SHEDS = 300, SHEDS_STILL = 50, BURSTS = 70, BURSTS_STILL = 14;
/** Bubbles in a corked bottle, and the stretch of it that they rise through, from its foot up. */
const BUBBLES = 11, LOW = 52, RISE = 82;

interface Blob { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }
const any = (by: number) => (Math.random() - 0.5) * 2 * by;
const part01 = (v: number) => v - Math.floor(v);

/** Bubbles that rise in every corked bottle. They are drawn over its glass, which would blur them too much to be seen. */
export function drawBubbles(props: Props, glass: readonly (readonly [Glass, Pose])[], step: number, calm: boolean): void {
  for (const [g, at] of glass) {
    if (!GLASS[g.kind].corked && !g.fizzing) continue;
    for (let i = 0; i < BUBBLES; i++) {
      const up = part01(i * 0.618 + (calm ? 0 : (step * (1 + (i % 3) * 0.4)) / 420)), wide = up > 0.72 ? 6 : 24;
      const x = (part01(i * 0.381 + 0.2) - 0.5) * 2 * wide + Math.sin(up * 14 + i) * 2;
      props.disc(...placeOn(at, x, LOW - RISE * up), 2.6 + (i % 3) * 1.3, BUBBLE);
    }
  }
}

/** Foam out of a bottle that is off, its cork, and the splash as it bursts. Pale and wet: it gives no light, hangs for a moment and then drips. Only for looks. */
export class Foam {
  private blobs: Blob[] = [];
  private corks: (Blob & { a: number })[] = [];
  private owed = 0;
  private calm: () => boolean;
  constructor(calm: () => boolean) { this.calm = calm; }

  private add([x, y]: Point, vx: number, vy: number, size: number, life: number): void {
    this.blobs.push({ x, y, vx, vy, size, life, age: 0 });
  }

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type === 'fizzes') {
        const { x, y, a } = e.glass, [cx, cy] = placeOn({ x, y, a }, 0, -70);
        this.corks.push({ x: cx, y: cy, vx: Math.sin(a) * 900 + any(120), vy: -Math.cos(a) * 900, age: 0, life: 1.6, size: 9, a });
      }
      if (e.type !== 'shattered' || !e.glass.fizzing) continue;
      for (let i = 0; i < (this.calm() ? BURSTS_STILL : BURSTS); i++) {
        const way = Math.random() * Math.PI * 2, fast = Math.random() * 620;
        this.add([e.glass.x + any(20), e.glass.y + any(20)], Math.cos(way) * fast, Math.sin(way) * fast - 120, 8 + Math.random() * 17, 0.6 + Math.random() * 0.8);
      }
    }
  }

  advance(dt: number, world: World, part: number): void {
    const off = world.glass.filter(g => g.fizzing?.off && !g.going);
    this.owed = off.length ? this.owed + dt * (this.calm() ? SHEDS_STILL : SHEDS) : 0;
    for (; this.owed >= 1; this.owed--) for (const g of off) {
      const at = poseOf(g, part), back = Math.random() * dt, [x, y] = placeOn(at, any(5), SHAPES.fizzOpen.top - 4), out = 260 + Math.random() * 240;
      this.add([x - g.vx * back, y - g.vy * back], Math.sin(at.a) * out + g.vx * 0.15 + any(70), -Math.cos(at.a) * out + g.vy * 0.15 + any(70), 9 + Math.random() * 14, 0.5 + Math.random() * 0.7);
    }
    const slows = Math.exp(-dt * 4);
    for (const b of this.blobs) {
      b.age += dt;
      b.vx *= slows; b.vy = b.vy * slows + 420 * dt;
      b.x += b.vx * dt; b.y = Math.min(FLOOR, b.y + b.vy * dt);
    }
    for (const c of this.corks) {
      c.age += dt; c.vy += 2100 * dt; c.a += 14 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
    }
    this.blobs = this.blobs.filter(b => b.age < b.life);
    this.corks = this.corks.filter(c => c.age < c.life && c.y < FLOOR);
  }

  clear(): void { this.blobs = []; this.corks = []; }

  draw(props: Props): void {
    // the soft of it first, so that it runs together, and then the bubbles in it
    for (const { x, y, size, age, life } of this.blobs) props.smoke(x, y, size * (1.5 + 1.2 * (age / life)), FOAM, 0.85 * (1 - age / life));
    for (const { x, y, size, age, life } of this.blobs) props.disc(x, y, size * 0.5 * Math.sqrt(1 - age / life), FOAM);
    for (const { x, y, a, size } of this.corks) {
      const c = Math.sin(a) * size, s = -Math.cos(a) * size;
      props.bar(x - c, y - s, x + c, y + s, size, CORK);
    }
  }
}
