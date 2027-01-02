import { COLOURS } from '../data/colours.ts';
import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Blow, Glass } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; look: 'ember' | 'glint' | 'smoke'; turn: number }

/** A fleck of broken glass: a splinter, or finer dust that hangs. `phase` and `rate` are how it twinkles. */
interface Bit { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; colour: Rgb; phase: number; rate: number; dust: boolean; gold?: true }

const MOST = 900;
/** No more splinters are thrown once this many flecks are about. */
const MOST_SPLINTERS = 1500;
/** Flakes of gold from a gilded piece that pays more; a third of them with reduced motion. */
const GOLD_FLAKES = 75;
/** No more dust is raised once this many flecks are about, so splinters still have room. */
const MOST_DUST = 1300;
const WHITE: Rgb = [1, 1, 1], GOLD: Rgb = [1, 0.72, 0.2];
/** What pulls a splinter down, and the share of its speed the air takes each second. */
const FALL = 800, SLOWS = 1.3;
/** The same for dust, and how hard the air stirs it from side to side. */
const SETTLES = 46, HANGS = 4.2, STIRS = 10;
const SMOKE: Rgb = [0.3, 0.28, 0.27];
const spread = (by: number) => (Math.random() - 0.5) * by;

/** Embers, flashes, smoke and flecks of glass. Only for looks. With reduced motion there are no embers, and what they told is left to the rest. */
export class Sparks {
  private all: Spark[] = [];
  private bits: Bit[] = [];
  /** How much has broken just now. The more there is, the less each break throws. */
  private crowd = 0;
  private seconds = 0;
  readonly calm: () => boolean;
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

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type === 'cracked' || e.type === 'going') this.splinters(e.blow.x, e.blow.y, COLOURS[e.glass.hue]!.fleck, e.type === 'going' ? 5 : 9, 230);
      else if (e.type === 'shattered') this.shatter(e.glass, e.blow);
      else if (e.type === 'gilded') this.goldTo(e.from, e.to);
    }
  }

  private shatter(g: Glass, blow: Blow): void {
    const big = GLASS[g.kind].class === 'thick', hard = Math.min(1.5, 0.6 + blow.speed / 1100);
    this.crowd += big ? 2.5 : 1;
    const thin = 1 / (1 + Math.max(0, this.crowd - 2) * 0.45), vx = g.vx * 0.5, vy = g.vy * 0.4;
    const { fleck } = COLOURS[g.hue]!;
    this.splinters(g.x, g.y, fleck, (big ? 95 : 34) * thin * hard, (big ? 760 : 520) * hard, vx, vy);
    this.splinters(blow.x, blow.y, WHITE, (big ? 30 : 10) * thin, 700, vx, vy);
    this.dust(g.x, g.y, fleck, (big ? 150 : 42) * thin * hard, (big ? 420 : 230) * hard, vx * 0.7, vy * 0.5);
    if (g.gilded === 'bright') this.gold(g);
  }

  /** A trail of gold from one piece to the one that it gilds, which lasts the longer the nearer it is to that. */
  private goldTo(from: Glass, to: Glass): void {
    const many = this.calm() ? GOLD_FLAKES / 3 : GOLD_FLAKES, dx = to.x - from.x, dy = to.y - from.y;
    for (let i = 0; i < many; i++) {
      const at = (i + Math.random()) / many;
      this.bits.push({
        x: from.x + dx * at + spread(14), y: from.y + dy * at - Math.sin(at * Math.PI) * 60 + spread(14), vx: dx * 0.25, vy: dy * 0.25, age: 0, life: 0.35 + at * 0.6, size: 2.5 + Math.random() * 3,
        colour: GOLD, phase: Math.random() * Math.PI * 2, rate: 6 + Math.random() * 10, dust: false, gold: true,
      });
    }
  }

  /** What a gilded piece throws on top when it pays more. */
  private gold({ x, y, vx, vy }: Glass): void {
    for (let i = 0; i < (this.calm() ? GOLD_FLAKES / 3 : GOLD_FLAKES); i++) {
      const a = Math.random() * Math.PI * 2, v = 620 * Math.random() ** 0.6;
      this.bits.push({
        x, y, vx: Math.cos(a) * v + vx * 0.4, vy: Math.sin(a) * v - 260 + vy * 0.3, age: 0, life: 0.9 + Math.random() * 0.9, size: 3 + Math.random() * 4.5,
        colour: GOLD, phase: Math.random() * Math.PI * 2, rate: 6 + Math.random() * 10, dust: false, gold: true,
      });
    }
  }

  /** Fast flecks thrown every way from one place, two in five of them white. */
  private splinters(x: number, y: number, colour: Rgb, many: number, speed: number, vx = 0, vy = 0): void {
    for (let i = 0; i < many && this.bits.length < MOST_SPLINTERS; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.12 + Math.random() ** 1.7 * 1.5);
      this.bits.push({
        x, y, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v - 60 + vy, age: 0, life: 0.3 + Math.random() * 0.7, size: 0.8 + Math.random() ** 3 * 3.6,
        colour: Math.random() < 0.4 ? WHITE : colour, phase: Math.random() * Math.PI * 2, rate: 8 + Math.random() * 26, dust: false,
      });
    }
  }

  /** The pale puff: slow, fine flecks that start a little way out and hang in the air. */
  private dust(x: number, y: number, colour: Rgb, many: number, speed: number, vx: number, vy: number): void {
    const [r, g, b] = colour, pale: Rgb = [0.45 + r * 0.55, 0.45 + g * 0.55, 0.45 + b * 0.55];
    for (let i = 0; i < many && this.bits.length < MOST_DUST; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * Math.random() ** 0.6;
      this.bits.push({
        x: x + Math.cos(a) * 16, y: y + Math.sin(a) * 20, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + vy,
        age: 0, life: 0.8 + Math.random() * 1.5, size: 0.7 + Math.random() * 1.1,
        colour: pale, phase: Math.random() * Math.PI * 2, rate: 3 + Math.random() * 9, dust: true,
      });
    }
  }

  advance(dt: number): void {
    this.crowd *= Math.exp(-dt * 3.5);
    this.fly(dt);
    for (const s of this.all) {
      s.age += dt;
      if (s.look === 'ember') s.vy += 420 * dt;
      const keeps = Math.exp(-dt * 1.6);
      s.vx *= keeps; s.vy *= keeps;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    this.all = this.all.filter(s => s.age < s.life);
  }

  private fly(dt: number): void {
    this.seconds += dt;
    const flies = Math.exp(-dt * SLOWS), hangs = Math.exp(-dt * HANGS);
    for (const b of this.bits) {
      const keeps = b.dust ? hangs : flies;
      b.age += dt;
      b.vy += (b.dust ? SETTLES : FALL) * dt;
      b.vx *= keeps; b.vy *= keeps;
      if (b.dust) b.vx += Math.sin(this.seconds * 2 + b.phase) * STIRS * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    this.bits = this.bits.filter(b => b.age < b.life);
  }

  private drawBits(props: Props): void {
    for (const b of this.bits) {
      const left = 1 - b.age / b.life, twinkle = Math.max(0, Math.sin(b.phase + b.age * b.rate));
      const bright = b.gold ? (0.9 + 1.8 * twinkle ** 4) * Math.min(1, left * 2.5) : b.dust ? (0.16 + 2.4 * twinkle ** 10) * Math.min(1, left * 1.6) : (0.22 + 2.6 * twinkle ** 6) * Math.min(1, left * 2);
      const size = b.size * (b.dust ? 1 : 0.5 + 0.5 * left), [r, g, bl] = b.colour;
      props.bead(b.x, b.y, size, [r * 0.8 + 0.12, g * 0.8 + 0.12, bl * 0.8 + 0.12], bright, b.phase + b.age * b.rate * 0.4);
    }
  }

  draw(props: Props): void {
    this.drawBits(props);
    for (const s of this.all) {
      const left = 1 - s.age / s.life;
      if (s.look === 'smoke') props.smoke(s.x, s.y, s.size * (1.6 - left * 0.8), SMOKE, left * Math.min(1, s.age * 14) * 0.5);
      else if (s.look === 'glint') props.glow(s.x, s.y, s.size * (0.6 + 0.4 * left), COLOUR.flame, left * left * 1.7);
      else props.bead(s.x, s.y, s.size, [1, 0.3 + 0.35 * left, 0.06 + 0.12 * left], 2.4 * left, s.turn);
    }
  }
}
