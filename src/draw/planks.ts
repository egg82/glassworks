import { GRAVITY } from '../data/motion.ts';
import { FLOOR } from '../data/room.ts';
import type { RuleEvent } from '../rules/world.ts';
import type { Pose } from './pose.ts';
import type { Props } from './props.ts';
import { rack } from './scene.ts';

interface Plank extends Pose { vx: number; vy: number; w: number; half: number }

/** Racks that nothing holds any more. They fall behind the glass, touch nothing, and lie on the floor until the next room. */
export class Planks {
  private all: Plank[] = [];

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'rackFell') this.all.push({ x: e.rack.x, y: e.rack.y, a: e.rack.a, vx: e.rack.vx, vy: e.rack.vy, w: e.rack.w, half: e.rack.half });
  }

  advance(dt: number): void {
    for (const p of this.all) {
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt;
      const flat = Math.round(p.a / Math.PI) * Math.PI, low = FLOOR - 8 - Math.abs(Math.sin(p.a)) * p.half;
      if (p.y < low) continue;
      // one end lands first and the other follows it down
      p.y = low; p.vy = 0;
      p.vx *= Math.exp(-dt * 6);
      p.w = (flat - p.a) * 9;
    }
  }

  draw(props: Props): void { for (const p of this.all) rack(props, p.half, p); }
  clear(): void { this.all = []; }
}
