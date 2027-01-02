import { GRAVITY } from '../data/motion.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Rack } from '../rules/world.ts';
import { placeOn, type Pose } from './pose.ts';
import { COLOUR, type Props } from './props.ts';
import { rack } from './scene.ts';
import { shelfRack } from './shelves.ts';
import type { Sparks } from './sparks.ts';

interface Plank extends Pose { vx: number; vy: number; w: number; half: number; thick?: number; posts?: number; shelves?: Rack['shelves']; age: number }

/** Seconds in which a rack that nothing holds burns away. It is gone before it reaches the floor, so it never looks like something to hit. */
const BURNS = 0.5;
const FLAMES = 7;

/** Racks that have fallen. They catch fire as they go. With reduced motion they only fade. */
export class Planks {
  private all: Plank[] = [];

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'rackFell') this.all.push({ x: e.rack.x, y: e.rack.y, a: e.rack.a, vx: e.rack.vx, vy: e.rack.vy, w: e.rack.w, half: e.rack.half, thick: e.rack.thick, posts: e.rack.posts, shelves: e.rack.shelves, age: 0 });
  }

  advance(dt: number, sparks: Sparks): void {
    for (const p of this.all) {
      p.age += dt;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt;
      if (dt) for (let i = 0; i < 3; i++) sparks.embers(...placeOn(p, (Math.random() * 2 - 1) * p.half, 0), 1, 160, p.vx * 0.4, p.vy * 0.4);
    }
    this.all = this.all.filter(p => p.age < BURNS);
  }

  draw(props: Props, calm: boolean): void {
    for (const p of this.all) {
      const left = 1 - p.age / BURNS;
      if (p.shelves) shelfRack(props, p.half, p.shelves, p, left);
      else rack(props, p.half, p, left, p.thick, p.posts);
      if (calm) continue;
      for (let i = 0; i < FLAMES; i++) {
        const [x, y] = placeOn(p, ((i + 0.5) / FLAMES * 2 - 1) * p.half, p.shelves?.[i % p.shelves.length]!.y ?? 0);
        props.glow(x, y, 46, COLOUR.flame, 0.5 * left);
        props.flame(x, y + 7, 15 + 13 * Math.sin(Math.PI * Math.min(1, p.age / BURNS + 0.25)), i * 1.7, left);
      }
    }
  }

  clear(): void { this.all = []; }
}
