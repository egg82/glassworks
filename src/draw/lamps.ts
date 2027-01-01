import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Glass } from '../rules/world.ts';
import { placeOn, poseOf, type Pose } from './pose.ts';
import type { Props } from './props.ts';

/** Oil glows a little by itself, so that it shows through glass of any colour. */
const OIL: Rgb = [1, 0.86, 0.55], WICK: Rgb = [0.8, 0.74, 0.62], SOOT: Rgb = [0.012, 0.01, 0.01];
/** Seconds that a lamp's flame stands, and how tall it is at first. */
const STANDS = 0.7, TALL = 150;

/** What is in every oil lamp: oil and a wick, or soot once it has flared. It is only seen through its glass. */
export function drawOil(props: Props, glass: readonly (readonly [Glass, Pose])[]): void {
  for (const [g, at] of glass) {
    if (!GLASS[g.kind].oil) continue;
    const bar = (x0: number, y0: number, x1: number, y1: number, r: number, c: Rgb) => props.bar(...placeOn(at, x0, y0), ...placeOn(at, x1, y1), r, c);
    if (g.burnt) {
      bar(0, -78, 0, -18, 9, SOOT);
      bar(-24, 16, 24, 16, 17, SOOT);
      continue;
    }
    bar(0, -34, 0, 10, 3, WICK);
    for (const x of [-20, 0, 20]) props.glow(...placeOn(at, x, 19), 30, OIL, 1.1);
  }
}

/** The flames that stand on lamps just after they were lit. */
export class Flares {
  private all: { lamp: Glass; age: number }[] = [];

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'landed' && e.target.lamp) this.all.push({ lamp: e.target.lamp, age: 0 });
  }

  advance(dt: number): void {
    for (const f of this.all) f.age += dt;
    this.all = this.all.filter(f => f.age < STANDS);
  }

  clear(): void { this.all = []; }

  /** Where each flame stands, and how much of it is left. */
  private standing(part: number): { x: number; y: number; left: number; seed: number }[] {
    return this.all.map(({ lamp, age }) => { const [x, y] = placeOn(poseOf(lamp, part), 0, SHAPES[lamp.kind].top); return { x, y, left: 1 - age / STANDS, seed: lamp.id }; });
  }

  lights(part: number): { x: number; y: number; strength: number }[] { return this.standing(part).map(({ x, y, left }) => ({ x, y: y - 30, strength: 2 * left })); }

  draw(props: Props, part: number): void {
    for (const { x, y, left, seed } of this.standing(part)) {
      props.glow(x, y - 30, 170, [1, 0.5, 0.14], 0.8 * left);
      props.flame(x, y + 20, TALL * (0.35 + 0.65 * left), seed, Math.min(1, left * 2));
    }
  }
}
