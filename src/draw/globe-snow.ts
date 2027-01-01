import type { Liquid } from '../data/glass.ts';
import { GRAVITY } from '../data/motion.ts';
import { FLOOR } from '../data/room.ts';
import { between } from './drift.ts';
import { placeOn, type Pose } from './pose.ts';
import type { Wet } from './wet.ts';

/** How many fly out of full glass, and how far from its middle they start. */
const MANY = 70, FROM = 44;
/** They fall at this share of the pull of the earth, and lose this much of their speed in a second. */
const FALLS = 0.3, DRAGS = 1.6;

interface Flake { x: number; y: number; d: number; vx: number; vy: number; vd: number; r: number; lies: boolean; snow: NonNullable<Liquid['snow']> }

/** The snow out of a broken globe, in the air and on the floor. Only for looks. */
export class Flakes {
  private all: Flake[] = [];

  /** With reduced motion it lies there at once. */
  burst(at: Pose, v: { vx: number; vy: number }, snow: Flake['snow'], left: number, hard: number, calm: boolean): void {
    for (let i = 0; i < MANY * left; i++) {
      const turn = between(0, 6.3), out = Math.sqrt(Math.random()), [x, y] = placeOn(at, Math.cos(turn) * out * FROM, Math.sin(turn) * out * FROM), f = between(50, 380) * hard;
      const d = between(-34, 20), r = between(2.8, 5.2);
      this.all.push(calm ? { x: at.x + Math.cos(turn) * out * 190, y: FLOOR + d, d, vx: 0, vy: 0, vd: 0, r, lies: true, snow }
        : { x, y, d: 0, vx: v.vx * 0.7 + Math.cos(turn) * f, vy: v.vy * 0.6 + Math.sin(turn) * f - 130 * hard, vd: d, r, lies: false, snow });
    }
  }

  advance(dt: number): void {
    const keeps = Math.exp(-DRAGS * dt);
    for (const s of this.all) {
      if (s.lies) continue;
      s.vx *= keeps; s.vy = s.vy * keeps + GRAVITY * FALLS * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.d += s.vd * dt;
      if (s.y < FLOOR + s.d) continue;
      s.y = FLOOR + s.d;
      s.lies = true;
    }
  }

  /** Those that lie there, or those that fly. `left` is how much is left of each as it melts. */
  add(wet: Wet, lie: boolean, left: number): void {
    for (const s of this.all) if (s.lies === lie) wet.ellipse(s.x, s.y, s.r * left, s.r * left * (lie ? 0.6 : 1), 0, 5, s.r, s.snow);
  }

  clear(): void { this.all = []; }
}
