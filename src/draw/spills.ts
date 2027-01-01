import { GLASS, type Liquid } from '../data/glass.ts';
import { SIDE } from '../data/light.ts';
import { GRAVITY } from '../data/motion.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Blow, Glass } from '../rules/world.ts';
import { between } from './drift.ts';
import { Flakes } from './globe-snow.ts';
import type { Target } from './gl.ts';
import { placeOn, poseOf, type Pose } from './pose.ts';
import type { Wet } from './wet.ts';

/** How far up the picture the back wall's foot is from the line that glass lands on. `d` runs from there, at minus this, to the front edge. */
const DEEP = FLOOR - SIDE.foot, FRONT = 26;
/** How tall a circle on the floor is for its width, seen from where the player stands. */
const SLANT = 0.44;
/** A full bottle throws this many tongues, and each is a row of this many drops, smaller and faster toward its tip. */
const TONGUES = 15, DROPS = 9;
/** The most that lies there of one liquid at once. What lands after that only widens what is near. */
const MOST = 260;
/** Seconds a splash takes to spread, and then to run on. */
const SPREADS = 0.16, RUNS = 1.1;
/** After this many seconds what still creeps can't be seen. */
const STILL = 5;
/** Seconds after the run until it starts to dry, and that it takes. */
const LIES = 1.4, DRIES = 1.3;
/** Seconds that a cracked bottle leaks, how much stays in it for the splash, and in how many drops the rest comes out. */
const LEAKS = 2.2, KEEPS = 0.55, DRIPS = 48;

interface Drop {
  x: number; y: number; d: number; vx: number; vy: number; vd: number; r: number; of: Liquid;
  /** It makes the puddle, or it is too small to throw up more. */
  pools: boolean; small: boolean;
}
/** `d` is null on a wall, and there it runs down by `runs`. */
interface Stain { x: number; y: number; r: number; d: number | null; runs: number; age: number; slow: number; of: Liquid }

/** Each liquid that there is some of, in the order it came. */
const liquids = (some: readonly { of: Liquid }[]): Set<Liquid> => new Set(some.map(s => s.of));

/** What came out of broken glass: in the air, on the floor and on the walls. Only for looks. */
export class Spills {
  private drops: Drop[] = [];
  private stains: Stain[] = [];
  private flakes = new Flakes();
  /** How much is left in glass that leaks. */
  private left = new WeakMap<Glass, number>();
  private owed = 0;
  /** Something was spilt, and none of it has landed yet. */
  private falls = false;
  /** Where the first of it landed, until that is asked for. */
  private splat: number | null = null;
  private dry = 0;
  private over = 0;
  /** What lies there looks different from when it was last laid. */
  private changed = false;
  private calm: () => boolean;

  constructor(calm: () => boolean) { this.calm = calm; }

  /** How much of what was in it a piece of glass still has, from 1 to 0. */
  leftIn = (g: Glass): number => this.left.get(g) ?? 1;

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'shattered') this.burst(e.glass, e.blow);
  }

  /** Where a spill landed since the last call, or null. */
  landed(): number | null {
    const { splat } = this;
    this.splat = null;
    return splat;
  }

  private lands(x: number): void {
    if (this.falls) this.splat = x;
    this.falls = false;
  }

  private burst(g: Glass, blow: Blow): void {
    const { liquid, scale } = GLASS[g.kind], left = this.leftIn(g);
    if (!liquid || left <= 0.02) return;
    this.falls = true;
    const at = poseOf(g, 1), p = PROFILES[g.kind], [, my] = SHAPES[g.kind].middle, foot = liquid.downTo ?? p.foot, top = foot - (foot - liquid.upTo) * left;
    // glass that breaks on the floor throws it up and out, and only a hard blow throws it far
    const low = g.y + SHAPES[g.kind].reach > FLOOR - 12, hard = 0.6 + Math.min(1.5, blow.speed / 700);
    if (liquid.snow) this.flakes.burst(at, g, liquid.snow, left, hard, this.calm());
    if (this.calm()) return this.pour(g.x, left, liquid);
    for (let i = 0; i < TONGUES * left; i++) {
      const y = between(top, foot - 8), [x, y0] = placeOn(at, between(-0.8, 0.8) * p.radius(y) * scale, (y - my) * scale);
      const dx = x - blow.x + (g.x - blow.x) * 0.4, dy = y0 - blow.y + (g.y - blow.y) * 0.4, long = Math.hypot(dx, dy) + 12, f = between(120, 560) * hard;
      const vx = (dx / long) * f + between(-130, 130), vy = low ? -between(120, 680) : (dy / long) * f - between(0, 190), vd = between(-0.75, 0.25) * Math.random() * 620;
      for (let j = 0; j < DROPS; j++) {
        const k = (j + Math.random()) / DROPS, slow = 0.08 + 0.92 * k ** 1.3;
        this.drops.push({
          x: x + between(-5, 5), y: y0 + between(-5, 5), d: between(-20, 4), vx: g.vx * 0.8 + vx * slow + between(-38, 38), vy: (low ? 0 : g.vy * 0.8) + vy * slow + between(-38, 38),
          vd: vd * slow, r: (12 - 9.5 * Math.sqrt(k)) * between(0.7, 1.35), of: liquid, pools: j < 2, small: j > 4,
        });
      }
    }
  }

  /** With reduced motion it is on the floor at once, and only spreads. */
  private pour(x: number, left: number, of: Liquid): void {
    this.lands(x);
    for (let i = 0; i < 22 * left; i++) {
      const out = Math.random() ** 1.3, turn = between(0, 6.3);
      this.stain({ x: x + Math.cos(turn) * out * 130, y: 0, d: -24 + Math.sin(turn) * out * 42, r: between(18, 46) * (1.15 - out), runs: 0, age: 0, slow: 0.9, of });
    }
  }

  private stain(s: Stain): void {
    this.changed = true;
    const like = this.stains.filter(o => o.of === s.of), full = like.length >= MOST;
    const near = like.find(o => o.d !== null && s.d !== null && Math.hypot(o.x - s.x, (o.d - s.d) / SLANT) < (full ? 200 : o.r * 0.55));
    if (near && (s.r < near.r * 0.5 || full)) near.r = Math.min(90, Math.hypot(near.r, s.r * 0.7));
    else if (!full) this.stains.push(s);
  }

  /** `over` is while the run is, and `hurried` when the next room can't wait. */
  advance(dt: number, glass: readonly Glass[], over: boolean, hurried: boolean): void {
    for (const g of glass) if (g.cracked && GLASS[g.kind].liquid) this.leak(g, dt);
    this.changed ||= this.dry > 0 || this.stains.some(s => s.age < STILL);
    for (const s of this.stains) s.age += dt;
    this.drops = this.drops.filter(s => this.fly(s, dt));
    this.flakes.advance(dt);
    this.over = over ? this.over + dt : 0;
    if (hurried || this.over > LIES) this.dry += dt / (hurried ? 0.12 : DRIES);
    if (this.dry >= 1) this.clear();
  }

  private leak(g: Glass, dt: number): void {
    const share = (this.leftIn(g) - KEEPS) / (1 - KEEPS);
    if (share <= 0) return;
    // it runs slower as less stands above the crack
    const next = Math.max(0, Math.sqrt(share) - dt / LEAKS) ** 2;
    this.left.set(g, KEEPS + (1 - KEEPS) * next);
    const { scale } = GLASS[g.kind], of = GLASS[g.kind].liquid!, p = PROFILES[g.kind], [mx, my] = SHAPES[g.kind].middle, mark = g.marks[0];
    // from where it was struck, or as low down as makes it worth seeing
    const y = Math.min((of.downTo ?? p.foot) - 14, Math.max(mark?.y ?? 0, 16)), side = (mark?.x ?? 1) < 0 ? -1 : 1;
    for (this.owed += (share - next) * DRIPS; this.owed >= 1; this.owed--) {
      const [x, y0] = placeOn(poseOf(g, 1), (side * p.radius(y) - mx) * scale, (y - my) * scale), r = between(3.5, 5.5);
      if (this.calm()) this.stain({ x: g.x + between(-40, 40), y: 0, d: between(-26, 4), r: r * 3.6, runs: 0, age: 0, slow: 0.9, of });
      else this.drops.push({ x, y: y0, d: 0, vx: g.vx + side * between(10, 150), vy: g.vy + between(0, 30), vd: between(-150, 60), r, of, pools: true, small: true });
    }
  }

  /** Moves a drop on. False once it has landed. */
  private fly(s: Drop, dt: number): boolean {
    s.vy += GRAVITY * 0.92 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.d = Math.min(FRONT, s.d + s.vd * dt);
    const past = Math.max(-s.x, s.x - PLAY.width), { of } = s, side = past > (DEEP + s.d) / SIDE.falls && past > 0;
    if (side || (s.d <= -DEEP && s.y < SIDE.foot)) {
      this.stain({ x: s.x, y: s.y, d: null, r: s.r * (side ? 1 : 1.7), runs: s.r * between(4, 13), age: 0, slow: 0, of });
      return false;
    }
    s.d = Math.max(-DEEP, s.d);
    if (s.y < FLOOR + s.d) return true;
    const fast = Math.min(1, s.vy / 1100);
    if (!s.small) this.lands(s.x);
    this.stain({ x: s.x, y: 0, d: s.d, r: s.r * (s.pools ? between(3, 4.2) : 1.5 + fast), runs: 0, age: 0, slow: s.pools ? 0.42 : 0, of });
    if (s.small || s.r < 5) return false;
    for (let i = 0; i < 1 + 2 * fast; i++) {
      this.drops.push({ ...s, y: FLOOR + s.d - 2, vx: s.vx * 0.3 + between(-210, 210), vy: -between(120, 430) * fast, vd: between(-110, 60), r: s.r * between(0.16, 0.3), pools: false, small: true });
    }
    return false;
  }

  /** What lies on the floor and the walls, behind all that hangs. */
  drawFlat(wet: Wet, to: Target): void {
    for (const of of liquids(this.stains)) {
      if (this.changed || !wet.lies(of)) this.lay(wet, of);
      wet.drawLaid(to, of);
    }
    this.changed = false;
    this.flakes.add(wet, true, 1 - this.dry);
    wet.scatter(to);
  }

  private lay(wet: Wet, of: Liquid): void {
    const box = [Infinity, Infinity, -Infinity, -Infinity], dries = Math.sqrt(1 - this.dry);
    for (const s of this.stains) {
      if (s.of !== of) continue;
      const r = s.r * (0.35 + 0.65 * (1 - Math.exp(-s.age / (SPREADS * 0.5)))) * (1 + s.slow * (1 - Math.exp(-s.age / RUNS))) * dries, y = s.d === null ? s.y : FLOOR + s.d, down = s.runs * (1 - Math.exp(-s.age / RUNS)), far = r * 1.25 + 4;
      box[0] = Math.min(box[0]!, s.x - far); box[1] = Math.min(box[1]!, y - far); box[2] = Math.max(box[2]!, s.x + far); box[3] = Math.max(box[3]!, y + down + far);
      if (s.d !== null) wet.ellipse(s.x, y, r, r * SLANT, 0, 1, r);
      else {
        wet.ellipse(s.x, y, r, r, 0, 2, r);
        wet.ellipse(s.x, y + down / 2, r * 0.3, r * 0.4 + down / 2, 0, 2, r * 0.4 + down / 2);
        wet.ellipse(s.x, y + down, r * 0.38, r * 0.5, 0, 2, r);
      }
    }
    wet.lay(of, box);
  }

  /** What is in the air over `to`, the longer the faster it goes. */
  drawDrops(wet: Wet, to: Target): void {
    for (const of of liquids(this.drops)) {
      for (const s of this.drops) {
        if (s.of !== of) continue;
        const long = 1 + Math.min(0.9, Math.hypot(s.vx, s.vy) / 1000);
        wet.ellipse(s.x, s.y, s.r * long, s.r / Math.sqrt(long), Math.atan2(s.vy, s.vx), 3, s.r);
      }
      wet.splash(to, of);
    }
    this.flakes.add(wet, false, 1 - this.dry);
    wet.scatter(to);
  }

  drawIn(wet: Wet, glass: readonly (readonly [Glass, Pose])[]): void { for (const [g, at] of glass) wet.fill(g, at, this.leftIn(g)); }

  clear(): void {
    this.drops = [];
    this.stains = [];
    this.flakes.clear();
    this.dry = this.owed = 0;
    this.falls = false;
  }
}
