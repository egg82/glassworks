import type { Rgb } from '../data/light.ts';
import { COLOUR, type Props } from './props.ts';

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; look: 'ember' | 'glint' | 'smoke'; turn: number }

const MOST = 900;
const SMOKE: Rgb = [0.3, 0.28, 0.27];
const spread = (by: number) => (Math.random() - 0.5) * by;

/** Embers, flashes and smoke. Only for looks. With reduced motion there are no embers, and what they told is left to the rest. */
export class Sparks {
  private all: Spark[] = [];
  private calm: () => boolean;
  constructor(calm: () => boolean = () => false) { this.calm = calm; }

  private add(s: Omit<Spark, 'age' | 'turn'>): void {
    if (this.all.length < MOST) this.all.push({ ...s, age: 0, turn: Math.random() * 6 });
  }

  embers(x: number, y: number, many: number, speed: number, vx = 0, vy = 0): void {
    if (this.calm()) return;
    for (let i = 0; i < many; i++) {
      this.add({ x, y, vx: vx + spread(speed), vy: vy + spread(speed), life: 0.35 + Math.random() * 0.8, size: 1.8 + Math.random() * 2.2, look: 'ember' });
    }
  }
  glint(x: number, y: number, size: number, life = 0.14): void { this.add({ x, y, vx: 0, vy: 0, life, size, look: 'glint' }); }
  smoke(x: number, y: number, many: number, size: number): void {
    for (let i = 0; i < many; i++) {
      this.add({ x: x + spread(size), y: y + spread(size * 0.6), vx: spread(40), vy: -50 - Math.random() * 60, life: 0.5 + Math.random() * 0.5, size: size * (0.7 + Math.random() * 0.6), look: 'smoke' });
    }
  }

  advance(dt: number): void {
    for (const s of this.all) {
      s.age += dt;
      if (s.look === 'ember') s.vy += 420 * dt;
      const keeps = Math.exp(-dt * 1.6);
      s.vx *= keeps; s.vy *= keeps;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    this.all = this.all.filter(s => s.age < s.life);
  }

  draw(props: Props): void {
    for (const s of this.all) {
      const left = 1 - s.age / s.life;
      if (s.look === 'smoke') props.smoke(s.x, s.y, s.size * (1.6 - left * 0.8), SMOKE, left * Math.min(1, s.age * 14) * 0.5);
      else if (s.look === 'glint') props.glow(s.x, s.y, s.size * (0.6 + 0.4 * left), COLOUR.flame, left * left * 1.7);
      else props.bead(s.x, s.y, s.size, [1, 0.3 + 0.35 * left, 0.06 + 0.12 * left], 2.4 * left, s.turn);
    }
  }
}
