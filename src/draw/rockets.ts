import { COLOURS } from '../data/colours.ts';
import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { ROCKETS } from '../data/rockets.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Rocket } from '../rules/acting/rockets.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Glass, Point, World } from '../rules/world.ts';
import { placeOn, type Pose } from './pose.ts';
import type { Props } from './props.ts';
import { circle } from './rings.ts';

/** Where each stands in a bottle: how far off its axis, and the height of its tip on the profile. The last two stand behind the others. */
const STANDS = [[-20, 0], [-7, -12], [7, -6], [20, 4], [-13, -21], [13, -19]] as const;
/** Half as thick as its paper, as long as that and as its stick, and how much smaller it is in a bottle than in the air. */
const THICK = 7, LONG = 27, STICK = 30;
const WOOD: Rgb = [0.5, 0.36, 0.2], GOLD: Rgb = [1, 0.62, 0.2], PALE: Rgb = [1, 0.88, 0.62], SHADE: Rgb = [0.012, 0.012, 0.02];
/** Sparks a second that one sheds, and the stars that it bursts into. */
const SHEDS = 260, STARS = 40;
/** Seconds that the light of a burst lasts, and with reduced motion. */
const LIT = 0.22, LIT_STILL = 0.7;
/** About how far the stars get, and how bright the ring is that stands there in their place with reduced motion. */
const REACH = 150, RING = 0.5;

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; colour: Rgb; star: boolean }
const any = (by: number) => (Math.random() - 0.5) * 2 * by;
const fleck = (hue: number) => COLOURS[hue]!.fleck;
/** The same colour with less white in it, for a light that would wash out. */
const deep = ([r, g, b]: Rgb): Rgb => [r ** 3, g ** 3, b ** 3];

/** A rocket with its tip at a place, `ux`, `uy` the way it points. */
function drawOne(props: Props, [x, y]: Point, ux: number, uy: number, colour: Rgb): void {
  const at = (back: number): Point => [x - ux * back, y - uy * back];
  props.bar(...at(LONG), ...at(LONG + STICK), 1.6, WOOD);
  props.bar(...at(7), ...at(LONG), THICK, colour);
  props.bar(...at(15), ...at(19), THICK, PALE);
  props.bar(...at(3), ...at(8), THICK * 0.7, PALE);
  props.bar(...at(0), ...at(4), THICK * 0.35, PALE);
}

/** The dark behind the rockets in a bottle, which is seen through its glass. */
export function drawShade(props: Props, glass: readonly (readonly [Glass, Pose])[]): void {
  for (const [g, at] of glass) if (g.rockets) props.disc(...placeOn(at, 0, (22 - SHAPES[g.kind].middle[1]) * GLASS[g.kind].scale), 62, SHADE);
}

/** The rockets in every bottle that holds some. They are drawn over its glass, which would blur them too much to be known. */
export function drawBundles(props: Props, glass: readonly (readonly [Glass, Pose])[]): void {
  for (const [g, at] of glass) {
    const { scale } = GLASS[g.kind], my = SHAPES[g.kind].middle[1], foot = PROFILES[g.kind].foot;
    for (let i = (g.rockets ?? 0) - 1; i >= 0; i--) {
      const [x, y] = STANDS[i % STANDS.length]!, tip = placeOn(at, x * scale, (Math.min(y, foot - LONG - STICK) - my) * scale), c = fleck(ROCKETS.hues[i % ROCKETS.hues.length]!);
      drawOne(props, tip, Math.sin(at.a), -Math.cos(at.a), c);
    }
  }
}

/** Rockets in the air, the gold sparks behind them, and the stars they burst into. Only for looks. */
export class Rockets {
  private sparks: Spark[] = [];
  private bursts: { x: number; y: number; colour: Rgb; age: number }[] = [];
  private calm: () => boolean;
  constructor(calm: () => boolean) { this.calm = calm; }

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'rocketBurst') this.burst(e.rocket);
  }

  private burst({ x, y, hue }: Rocket): void {
    const colour = fleck(hue), turn = Math.random();
    this.bursts.push({ x, y, colour, age: 0 });
    for (let i = 0; i < STARS && !this.calm(); i++) {
      // most go as far as each other, so that it is a round burst, and a few stay in the middle
      const a = ((i + turn) / STARS) * Math.PI * 2 + any(0.08), v = (i % 4 ? 640 : 300) * (1 + any(0.13));
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.7 + Math.random() * 0.5, size: 5, colour: i % 4 ? colour : PALE, star: true });
    }
  }

  advance(dt: number, world: World, part: number): void {
    for (const r of this.calm() ? [] : flying(world)) for (let n = SHEDS * dt + Math.random(); n >= 1; n--) {
      const back = Math.random(), x = r.ox + (r.x - r.ox) * (part - back * 3), y = r.oy + (r.y - r.oy) * (part - back * 3), c = Math.cos(r.heads), s = Math.sin(r.heads);
      this.sparks.push({ x: x - c * LONG, y: y - s * LONG, vx: -c * 60 + any(48), vy: -s * 60 + any(48), age: 0, life: 0.45 + Math.random() * 0.75, size: 2.4 + Math.random() * 2.8, colour: GOLD, star: false });
    }
    for (const s of this.sparks) {
      const keeps = Math.exp(-dt * (s.star ? 3.6 : 2));
      s.age += dt;
      s.vx *= keeps; s.vy = s.vy * keeps + (s.star ? 300 : 130) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    this.sparks = this.sparks.filter(s => s.age < s.life);
    for (const b of this.bursts) b.age += dt;
    this.bursts = this.bursts.filter(b => b.age < LIT_STILL);
  }

  clear(): void { this.sparks = []; this.bursts = []; }

  lights(world: World): { x: number; y: number; strength: number }[] { return flying(world).map(({ x, y }) => ({ x, y, strength: 0.9 })); }

  draw(props: Props, world: World, part: number): void {
    for (const { x, y, vx, vy, age, life, size, colour, star } of this.sparks) {
      const left = 1 - age / life;
      if (star) props.streak(x - vx * 0.05, y - vy * 0.05, x, y, size, colour, 2 * left);
      props.bead(x, y, size * (0.5 + 0.5 * left), colour, (star ? 3 : 2.8) * left, age * 9);
    }
    for (const { x, y, colour, age } of this.bursts) {
      const calm = this.calm(), left = 1 - age / (calm ? LIT_STILL : LIT);
      if (left <= 0) continue;
      if (calm) circle(props, x, y, REACH, 4, RING * left, colour);
      else props.glow(x, y, 105, colour, 0.9 * left);
    }
    for (const r of flying(world)) {
      const x = r.ox + (r.x - r.ox) * part, y = r.oy + (r.y - r.oy) * part, c = Math.cos(r.heads), s = Math.sin(r.heads), tail: Point = [x - c * LONG, y - s * LONG];
      const colour = fleck(r.hue);
      drawOne(props, [x, y], c, s, colour);
      props.streak(tail[0] - c * 70, tail[1] - s * 70, ...tail, 8, GOLD, 0.9);
      props.glow(...tail, 34, GOLD, 0.9);
      props.glow(x, y, 48, deep(colour), 2);
    }
  }
}

const flying = (world: World): Rocket[] => (world.rockets ?? []).filter(r => !r.waits);
